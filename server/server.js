// Serveur OCTORAIL : sert le build (dist/) et relaie l'état des salons (1 à 8 joueurs).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
import { WebSocketServer } from 'ws';
import { createSalon } from './salon.cjs';

const PORT = +process.env.PORT || 8787;
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

// aucun script hors des fichiers du jeu ; connect-src : /ping et salon de l'hôte, à son adresse
const SECU = { 'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' http: ws:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", 'x-content-type-options': 'nosniff' };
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

createSalon({ WebSocketServer, server: http, originOk });

http.listen(PORT, () => console.log(`OCTORAIL serveur sur http://localhost:${PORT}`));
