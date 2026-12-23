// Serveur OCTORAIL : sert le build (dist/) et relaie l'état des salons (1 à 8 joueurs).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
import { WebSocketServer } from 'ws';

const PORT = +process.env.PORT || 8787;
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };

// aucun script hors des fichiers du jeu ; connect-src : /ping et salon de l'hôte, à son adresse
const SECU = { 'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' http: ws:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", 'x-content-type-options': 'nosniff' };
// salon : seulement depuis le jeu (page servie par ce serveur, ou par l'OCTORAIL.exe d'un ami, toujours en local), jamais depuis un site visité
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;
const originOk = req => { const o = req.headers.origin; if (!o) return true; try { const u = new URL(o); return LOCAL.test(u.hostname) || u.host === req.headers.host; } catch { return false; } };

const http = createServer(async (req, res) => {
  try {
    let p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    if (p === '/info' || p === '\\info') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ips: Object.values(networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address), port: PORT })); }
    if (p === '/ping' || p === '\\ping') { res.writeHead(200, { 'access-control-allow-origin': '*' }); return res.end('ok'); }
    if (p === '/' || p === '\\') p = '/index.html';
    const file = join(DIST, p);
    if (!file.startsWith(DIST)) throw 0;
    const data = await readFile(file);
    res.writeHead(200, { ...SECU, 'content-type': TYPES[extname(file)] || 'application/octet-stream' }); res.end(data);
  } catch { res.writeHead(404); res.end('not found'); }
});

const txt = (v, d, n) => (typeof v === 'string' && v ? v : d).slice(0, n);
const rooms = new Map(); // code -> { players: Map(id -> {ws, state}), shared }
let nextId = 1;
const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 512 * 1024, verifyClient: ({ req }) => originOk(req) });

wss.on('connection', (ws, req) => {
  ws.on('error', () => {});   // trame invalide : ws ferme la connexion, le salon continue
  const code = (new URL(req.url, 'http://x').searchParams.get('room') || 'public').toUpperCase().slice(0, 12);
  if (!rooms.has(code)) rooms.set(code, { players: new Map(), shared: null });
  const room = rooms.get(code);
  if (room.players.size >= 8) { ws.send(JSON.stringify({ t: 'full' })); ws.close(); return; }
  const id = nextId++;
  const used = new Set([...room.players.values()].map(p => p.slot));
  let slot = 0; while (used.has(slot)) slot++;
  const me = { ws, info: null, state: null, slot };
  room.players.set(id, me);
  const bcast = (o, except) => { const s = JSON.stringify(o); for (const [pid, p] of room.players) if (pid !== except && p.ws.readyState === 1) p.ws.send(s); };

  const receive = raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') {
      me.info = { name: txt(m.name, 'Passager', 14), color: txt(m.color, '#e0703a', 9) };
      const others = [...room.players].filter(([pid, p]) => pid !== id && p.info).map(([pid, p]) => ({ id: pid, ...p.info, state: p.state, slot: p.slot }));
      ws.send(JSON.stringify({ t: 'welcome', id, room: code, others, shared: room.shared, slot }));
      bcast({ t: 'join', id, ...me.info, slot }, id);
    } else if (m.t === 'state') { me.state = m.s; bcast({ t: 'state', id, s: m.s }, id); }
    else if (m.t === 'shared') { room.shared = m.shared; bcast({ t: 'shared', shared: m.shared, from: id }, id); }
    else if (m.t === 'event') { bcast({ t: 'event', id, e: m.e }, id); }
  };
  ws.on('message', raw => { try { receive(raw); } catch {} });   // message illisible : ignoré
  ws.on('close', () => { room.players.delete(id); bcast({ t: 'leave', id }); if (!room.players.size) rooms.delete(code); });
});

http.listen(PORT, () => console.log(`OCTORAIL serveur sur http://localhost:${PORT}`));
