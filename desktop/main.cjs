// OCTORAIL — application de bureau (Electron) : une vraie fenêtre de jeu, aucun terminal.
// Le serveur de salon (multijoueur 1-8) tourne caché dans l'application : héberger = ce PC, rejoindre = adresse d'un ami (Hamachi…).
const { app, BrowserWindow, Menu, shell, dialog, net } = require('electron');
const { exec } = require('node:child_process');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { WebSocketServer } = require('ws');

const DIST = path.join(__dirname, 'game');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
let PORT = 8787;
// aucun script hors des fichiers du jeu ; connect-src : /ping et salon de l'hôte, à son adresse
const SECU = { 'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' http: ws:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", 'x-content-type-options': 'nosniff' };
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;
const hostname = u => { try { return new URL(u).hostname; } catch { return ''; } };
// salon : seulement depuis le jeu (le nôtre ou celui d'un ami, toujours servi en local), jamais depuis un site visité
const originOk = req => !req.headers.origin || LOCAL.test(hostname(req.headers.origin));
// commandes de l'application (/firewall, /update) : seulement notre propre fenêtre
const ownPage = req => LOCAL.test(hostname('http://' + req.headers.host)) && originOk(req) && [undefined, 'same-origin'].includes(req.headers['sec-fetch-site']);
const myIps = () => Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address + (PORT !== 8787 ? ':' + PORT : ''));

function startServer() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
      const local = /^(::1|127\.|::ffff:127\.)/.test(req.socket.remoteAddress || '') && ownPage(req);
      if (p === '/ping') { res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }); return res.end('{"ok":true}'); }
      if (p === '/firewall' && local) {
        // règle d'entrée pour le port du jeu sur tous les profils (privé + public : Hamachi est « public ») ; Windows demande l'autorisation admin
        const exe = process.execPath.replace(/'/g, "''");
        const cmd = `powershell -NoProfile -Command "Start-Process netsh -Verb RunAs -WindowStyle Hidden -ArgumentList 'advfirewall firewall add rule name=OCTORAIL dir=in action=allow protocol=TCP localport=8787-8797 profile=any'; Start-Process netsh -Verb RunAs -WindowStyle Hidden -ArgumentList 'advfirewall firewall add rule name=OCTORAIL-app dir=in action=allow program=\"${exe}\" profile=any'"`;
        exec(cmd, err => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: !err, err: err ? String(err.message).slice(0, 200) : null })); }); return;
      }
      if (p === '/update/info' && local) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(UPD)); }
      if (p === '/update/go' && local) { doUpdate(); res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"ok":true}'); }
      if (p === '/info') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ips: myIps(), port: PORT, desktop: true })); }
      if (p === '/' || p === '') p = '/index.html';
      const f = path.normalize(path.join(DIST, p));
      if (!f.startsWith(DIST)) { res.writeHead(400); return res.end(); }
      fs.readFile(f, (err, data) => { if (err) { res.writeHead(404); return res.end(); } res.writeHead(200, { ...SECU, 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(data); });
    });
    const txt = (v, d, n) => (typeof v === 'string' && v ? v : d).slice(0, n);
    const rooms = new Map(); let nextId = 1;
    const wss = new WebSocketServer({ server: srv, path: '/ws', maxPayload: 512 * 1024, verifyClient: ({ req }) => originOk(req) });
    wss.on('error', () => {});
    wss.on('connection', (ws, req) => {
      ws.on('error', () => {});   // trame invalide : ws ferme la connexion, le salon continue
      const code = (new URL(req.url, 'http://x').searchParams.get('room') || 'public').toUpperCase().slice(0, 12);
      if (!rooms.has(code)) rooms.set(code, { players: new Map(), shared: null });
      const room = rooms.get(code);
      if (room.players.size >= 8) { ws.send(JSON.stringify({ t: 'full' })); ws.close(); return; }
      const id = nextId++, used = new Set([...room.players.values()].map(p => p.slot)); let slot = 0; while (used.has(slot)) slot++;
      const me = { ws, info: null, state: null, slot }; room.players.set(id, me);
      const bcast = (o, ex) => { const s = JSON.stringify(o); for (const [pid, p] of room.players) if (pid !== ex && p.ws.readyState === 1) p.ws.send(s); };
      const receive = raw => { let m; try { m = JSON.parse(raw); } catch { return; }
        if (!m || typeof m !== 'object') return;
        if (m.t === 'hello') { me.info = { name: txt(m.name, 'Passager', 14), color: txt(m.color, '#e0703a', 9) };
          const others = [...room.players].filter(([pid, p]) => pid !== id && p.info).map(([pid, p]) => ({ id: pid, ...p.info, state: p.state, slot: p.slot }));
          ws.send(JSON.stringify({ t: 'welcome', id, room: code, others, shared: room.shared, slot })); bcast({ t: 'join', id, ...me.info, slot }, id); }
        else if (m.t === 'state') { me.state = m.s; bcast({ t: 'state', id, s: m.s }, id); }
        else if (m.t === 'shared') { room.shared = m.shared; bcast({ t: 'shared', shared: m.shared, from: id }, id); }
        else if (m.t === 'event') bcast({ t: 'event', id, e: m.e }, id); };
      ws.on('message', raw => { try { receive(raw); } catch {} });   // message illisible : ignoré
      ws.on('close', () => { room.players.delete(id); bcast({ t: 'leave', id }); if (!room.players.size) rooms.delete(code); });
    });
    srv.on('error', e => { if (e.code === 'EADDRINUSE' && PORT < 8797) { PORT++; srv.listen(PORT, '0.0.0.0'); } else resolve(null); });
    srv.on('listening', () => resolve(PORT));
    srv.listen(PORT, '0.0.0.0');
  });
}

// --- mise à jour obligatoire : on compare la version avec release/version.json sur GitHub (dépôt public)
const VERSION_URL = 'https://raw.githubusercontent.com/ErwannL/OCTORAIL/claude/vigilant-gates-gz038s/release/version.json';
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) > (y[i] || 0)) return true; if ((x[i] || 0) < (y[i] || 0)) return false; } return false; };
// état de la mise à jour, lu par le jeu (fenêtre modale aux couleurs d'OCTORAIL) via /update/*
const UPD = { available: false, current: process.env.OCTO_FAKE_VERSION || app.getVersion(), latest: null, url: null, state: 'idle', progress: 0, error: null };
async function checkUpdate() {
  try { const r = await net.fetch(VERSION_URL + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; const v = await r.json();
    if (v.version && newer(v.version, process.env.OCTO_FAKE_VERSION || app.getVersion())) Object.assign(UPD, { available: true, latest: v.version, url: v.url }); } catch {}
}
async function doUpdate() {
  if (UPD.state === 'downloading') return; UPD.state = 'downloading'; UPD.progress = 0;
  try {
    const res = await net.fetch(UPD.url); if (!res.ok) throw new Error('HTTP ' + res.status);
    const total = +res.headers.get('content-length') || 75e6, chunks = []; let got = 0; const rd = res.body.getReader();
    for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(Buffer.from(value)); got += value.length; UPD.progress = Math.min(0.99, got / total); }
    const dir = path.dirname(process.env.PORTABLE_EXECUTABLE_FILE || process.execPath), dest = path.join(dir, 'OCTORAIL-' + UPD.latest + '.exe');
    fs.writeFileSync(dest, Buffer.concat(chunks)); UPD.progress = 1; UPD.state = 'restarting';
    setTimeout(() => { require('node:child_process').spawn(dest, [], { detached: true, stdio: 'ignore' }).unref(); app.quit(); }, 1200);
  } catch (e) { UPD.state = 'error'; UPD.error = String(e.message || e); }
}

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  if (app.isPackaged || process.env.OCTO_TEST_UPDATE) await checkUpdate();
  const port = await startServer();
  const win = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 540, title: 'OCTORAIL', backgroundColor: '#120d08', autoHideMenuBar: true, show: false,
    icon: path.join(__dirname, 'icon.png'), webPreferences: { backgroundThrottling: false } });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!LOCAL.test(hostname(url))) e.preventDefault(); });   // la fenêtre reste sur le jeu
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && (i.key === 'F11' || (i.alt && i.key === 'Enter'))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.loadURL(`http://localhost:${port || 8787}/`);
});
app.on('window-all-closed', () => app.quit());
