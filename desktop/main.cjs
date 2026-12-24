// OCTORAIL — application de bureau (Electron) : une vraie fenêtre de jeu, aucun terminal.
// Le serveur de salon (multijoueur 1-8) tourne caché dans l'application : héberger = ce PC, rejoindre = adresse d'un ami (Hamachi…).
const { app, BrowserWindow, Menu, shell, dialog, net, session } = require('electron');
const http = require('node:http'), tcp = require('node:net'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { WebSocketServer } = require('ws');
const { createSalon } = require('./salon.cjs');
const { createUpdater } = require('./maj.cjs');
const { allowFriends } = require('./parefeu.cjs');

const AFTER_UPDATE = process.argv.includes('--maj');   // lancé par la version précédente, qui est en train de se fermer
const wait = ms => new Promise(r => setTimeout(r, ms));
// journal pour comprendre un problème chez un joueur : %APPDATA%\OCTORAIL\journal.txt, jamais envoyé
const LOG = path.join(app.getPath('userData'), 'journal.txt');
const log = m => { try { if (fs.statSync(LOG, { throwIfNoEntry: false })?.size > 2e5) fs.renameSync(LOG, LOG + '.1'); fs.mkdirSync(path.dirname(LOG), { recursive: true }); fs.appendFileSync(LOG, `${new Date().toISOString()} ${m}\n`); } catch {} };
const since = () => `(${((Date.now() - process.getCreationTime()) / 1000).toFixed(1)} s)`;
process.on('uncaughtException', e => log('erreur : ' + (e.stack || e)));
process.on('unhandledRejection', e => log('promesse : ' + (e?.stack || e)));

const DIST = path.join(__dirname, 'game');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp' };
const HOME = 8787; let PORT = HOME;
// aucun script hors des fichiers du jeu ; connect-src : /ping et salon de l'hôte, à son adresse
const SECU = { 'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' http: ws:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", 'x-content-type-options': 'nosniff' };
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;
const hostname = u => { try { return new URL(u).hostname; } catch { return ''; } };
// salon : seulement depuis le jeu (le nôtre ou celui d'un ami, toujours servi en local), jamais depuis un site visité
const originOk = req => !req.headers.origin || LOCAL.test(hostname(req.headers.origin));
// commandes de l'application (/firewall, /update) : seulement notre propre fenêtre
const ownPage = req => LOCAL.test(hostname('http://' + req.headers.host)) && originOk(req) && [undefined, 'same-origin'].includes(req.headers['sec-fetch-site']);
// adresses de ce PC, Hamachi en premier ; « lan » : celle du WiFi ou du câble, sans les réseaux virtuels
const VIRTUAL = /hamachi|zerotier|tailscale|radmin|virtualbox|vmware|vethernet|wsl|docker|vpn|wireguard|bluetooth/i;
function myIps() {
  const all = Object.entries(os.networkInterfaces()).flatMap(([name, l]) => l.filter(i => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.')).map(i => ({ name, ip: i.address })));
  const suffix = PORT !== HOME ? ':' + PORT : '', add = i => i ? i.ip + suffix : null, real = all.filter(i => !VIRTUAL.test(i.name) && !i.ip.startsWith('25.'));
  const hamachi = all.find(i => /hamachi/i.test(i.name)) || all.find(i => i.ip.startsWith('25.')), lan = real.find(i => i.ip.startsWith('192.168.')) || real[0];
  return { ips: [...new Set([hamachi, lan, ...all])].filter(Boolean).map(add), hamachi: add(hamachi), lan: add(lan), raw: all.map(i => i.ip) };
}
// le jeu n'écoute que ce PC tant que le joueur n'héberge pas : pas de question du pare-feu Windows pour une partie solo
const doors = new Map(); let server = null, hosting = null;
function openDoors() {
  const now = myIps().raw; for (const [ip, d] of doors) if (!now.includes(ip)) { d.close(); doors.delete(ip); }   // réseau quitté
  for (const ip of now) if (!doors.has(ip)) {
    const d = tcp.createServer(s => server.emit('connection', s)); doors.set(ip, d);
    d.on('error', e => { log(`salon : ${ip}:${PORT} ${e.code}`); doors.delete(ip); }); d.listen(PORT, ip);
  }
}
function host() { if (hosting) return; openDoors(); hosting = setInterval(openDoors, 5000); }   // Hamachi démarré après coup

function startServer() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
      const local = /^(::1|127\.|::ffff:127\.)/.test(req.socket.remoteAddress || '') && ownPage(req);
      if (p === '/ping') { res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }); return res.end('{"ok":true}'); }
      const json = o => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
      if (p === '/firewall' && local) return void allowFriends(process.execPath).then(json);
      if (p === '/host' && local) { host(); return json({ ok: true }); }
      if (p === '/update/info' && local) return void UPD.check().then(() => json(UPD.state));
      if (p === '/update/go' && local) { UPD.go(); return json({ ok: true }); }
      if (p === '/info' && local) return json({ ...myIps(), port: PORT, desktop: true });
      if (p === '/' || p === '') p = '/index.html';
      const f = path.normalize(path.join(DIST, p));
      if (!f.startsWith(DIST)) { res.writeHead(400); return res.end(); }
      fs.readFile(f, (err, data) => { if (err) { res.writeHead(404); return res.end(); } res.writeHead(200, { ...SECU, 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(data); });
    });
    createSalon({ WebSocketServer, server: srv, originOk }); server = srv;
    // après une mise à jour, on attend que l'ancienne version rende le port : c'est celui que les amis connaissent
    let tries = AFTER_UPDATE ? 40 : 0, random = false;
    srv.on('error', e => {
      if (tries-- > 0 && e.code === 'EADDRINUSE') setTimeout(() => srv.listen(PORT, '127.0.0.1'), 250);
      else if (PORT && PORT < 8797) srv.listen(++PORT, '127.0.0.1');
      else if (!random) { random = true; srv.listen(PORT = 0, '127.0.0.1'); }   // tous pris : un port libre au hasard
      else { log('serveur : ' + e.message); PORT = null; resolve(null); }
    });
    srv.on('listening', () => { PORT = srv.address().port; resolve(PORT); });
    srv.listen(PORT, '127.0.0.1');
  });
}

// --- mise à jour obligatoire (desktop/maj.cjs), lue par le jeu (fenêtre modale aux couleurs d'OCTORAIL) via /update/*
// OCTO_FAKE_VERSION et OCTO_BRANCH : essais seulement (se croire plus ancien, lire une autre branche du même dépôt)
const UPD = createUpdater({
  fetch: (u, o) => net.fetch(u, o), current: process.env.OCTO_FAKE_VERSION || app.getVersion(), branch: process.env.OCTO_BRANCH, log,
  exe: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath, spare: app.getPath('downloads'), args: process.argv.filter(a => a.startsWith('--user-data-dir=')), replaced: process.env.OCTO_ANCIEN,
  onLaunched: done => { if (done) setTimeout(() => app.quit(), 1200); else app.releaseSingleInstanceLock(); },
  onLaunchFailed: () => app.requestSingleInstanceLock(),
});
if (!app.isPackaged && !process.env.OCTO_TEST_UPDATE) UPD.check = async () => false;

let win = null, crashes = 0;
function openWindow() {
  win = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 540, title: 'OCTORAIL', backgroundColor: '#120d08', autoHideMenuBar: true, show: false,
    icon: path.join(__dirname, 'icon.png'), webPreferences: { backgroundThrottling: false } });
  // dès que l'écran titre est dessiné (le bandeau du lanceur patiente jusque-là), au plus tard 4 s après
  const show = () => { if (!win.isDestroyed() && !win.isVisible()) { win.show(); log('fenêtre affichée ' + since()); } }; win.once('ready-to-show', show); setTimeout(show, 4000);
  win.webContents.once('did-finish-load', () => log('page chargée ' + since()));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!LOCAL.test(hostname(url))) e.preventDefault(); });   // la fenêtre reste sur le jeu
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && (i.key === 'F11' || (i.alt && i.key === 'Enter'))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  // le jeu a planté (mémoire, pilote graphique) : on recharge, la partie reprend à la dernière sauvegarde
  win.webContents.on('render-process-gone', (e, d) => {
    log(`page arrêtée : ${d.reason} ${d.exitCode}`); if (d.reason === 'clean-exit') return;
    if (++crashes <= 2) return win.reload();
    dialog.showErrorBox('OCTORAIL', `Le jeu s'est arrêté plusieurs fois (${d.reason}). Mets à jour le pilote de ta carte graphique, puis relance-le.\n\nThe game crashed several times. Update your graphics driver, then start it again.\n\n${LOG}`); app.quit();
  });
  win.loadURL(`http://localhost:${HOME}/`);
}
// Chromium garde jusqu'à une minute la progression en mémoire : on l'écrit sur le disque souvent, pour ne rien perdre si le jeu ou le PC est coupé
const saveNow = () => { try { session.defaultSession.flushStorageData(); } catch {} };
app.on('child-process-gone', (e, d) => log(`processus ${d.type} arrêté : ${d.reason} ${d.exitCode}`));
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

// avant Chromium (desktop/demarrage.mjs) ; false : ce lancement s'arrête là
async function prepare() {
  // une seule partie à la fois : un deuxième lancement ramène la fenêtre déjà ouverte
  let first = app.requestSingleInstanceLock(); for (let i = 0; !first && AFTER_UPDATE && i < 40; i++) { await wait(250); first = app.requestSingleInstanceLock(); }
  if (!first) { app.quit(); return false; }
  const port = await startServer();
  // la page s'ouvre toujours à la même adresse, celle où Chromium range la progression, même quand le port 8787 est pris
  app.commandLine.appendSwitch('host-resolver-rules', `MAP localhost:${HOME} 127.0.0.1:${port}, MAP localhost 127.0.0.1`);
  // PC à deux cartes graphiques : Windows donnerait la puce intégrée à un exe qu'il ne connaît pas
  app.commandLine.appendSwitch('force_high_performance_gpu');
  return true;
}
async function run() {
  await app.whenReady();
  log(`OCTORAIL ${app.getVersion()}, Electron ${process.versions.electron}, Windows ${os.release()}, port ${PORT}, ${UPD.exe} ${since()}`);
  if (!PORT) { dialog.showErrorBox('OCTORAIL', `Le jeu n'a pas pu démarrer son serveur local. Relance-le, ou redémarre le PC.\n\nThe game could not start its local server.\n\n${LOG}`); return app.quit(); }
  Menu.setApplicationMenu(null); UPD.check(); openWindow(); setInterval(saveNow, 5000); win.on('query-session-end', saveNow);   // arrêt de Windows
  setTimeout(() => { if (app.isPackaged) UPD.tidy(); }, 10000);
}
module.exports = { prepare, run };
