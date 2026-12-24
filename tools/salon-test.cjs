// Test du salon multijoueur (server/salon.cjs) : node tools/salon-test.cjs
const http = require('node:http'), net = require('node:net'), { WebSocketServer, WebSocket } = require('ws'), { createSalon } = require('../server/salon.cjs');
let failed = 0; const ok = (n, c, d = '') => { console.log((c ? '✔ ' : '✖ ') + n + (c ? '' : '  → ' + d)); if (!c) failed++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function salon(limits, f) {
  const server = http.createServer((q, r) => r.end('ok')); createSalon({ WebSocketServer, server, originOk: r => !r.headers.origin || /localhost/.test(r.headers.origin), limits });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const port = server.address().port, all = [];
  const join = (name, room = 'A', o = {}) => new Promise((res, rej) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?room=${room}`, o); all.push(ws); ws.got = []; ws.code = null;
    ws.on('open', () => name && ws.send(JSON.stringify({ t: 'hello', name, color: '#fff' }))); ws.on('error', rej); ws.on('close', c => { ws.code = c; });
    ws.on('message', m => { const j = JSON.parse(m); ws.got.push(j); if (j.t === 'welcome' || j.t === 'full') { ws.id = j.id; res(ws); } }); if (!name) ws.on('open', () => res(ws)); });
  try { await f({ join, port }); } finally { for (const w of all) w.terminate(); server.closeAllConnections(); server.close(); }
}
const last = (ws, t) => ws.got.filter(m => m.t === t).pop(), say = (ws, o) => ws.send(typeof o === 'string' ? o : JSON.stringify(o));
(async () => {
  await salon({}, async ({ join, port }) => {
    const a = await join('Ana'), b = await join('Bob'); await wait(50);
    ok('chacun voit l\'autre', last(a, 'join')?.name === 'Bob' && last(b, 'welcome').others[0]?.name === 'Ana');
    say(a, { t: 'state', s: { p: [1, 2, 3] } }); say(a, { t: 'event', e: 'whistle' }); say(a, { t: 'shared', shared: { credits: 5 } }); await wait(50);
    ok('position, sifflet et progression relayés', last(b, 'state')?.s.p[2] === 3 && last(b, 'event')?.e === 'whistle' && last(b, 'shared')?.shared.credits === 5);
    for (const bad of ['{', 'null', '[]', '{"t":"shared","shared":null}', '{"t":"shared","shared":[1]}', '{"t":"hello","name":{}}']) say(a, bad); await wait(50);
    const c = await join('Cy'); ok('message illisible ignoré, progression intacte', last(c, 'welcome').shared?.credits === 5);
    const d = await join('Dan', 'B'); ok('les salons sont séparés', last(d, 'welcome').others.length === 0 && last(d, 'welcome').shared === null);
    b.close(); await wait(50); ok('départ annoncé', last(a, 'leave')?.id === b.id);
    ok('site web refusé', await join('X', 'A', { origin: 'https://exemple.fr' }).then(() => false, () => true));
    const quiet = await join(null); say(quiet, { t: 'shared', shared: { credits: 999 } }); await wait(50); ok('rien avant de s\'être présenté', last(a, 'shared')?.shared.credits !== 999);
    for (const p of ['//', '/%', '/ws?room=%', 'http://[', '*']) await new Promise(r => { const s = net.connect(port, '127.0.0.1', () => s.end(`GET ${p} HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`)); s.on('error', r).on('close', r); s.resume(); setTimeout(() => s.destroy(), 200); });
    ok('adresse tordue : le salon continue', !!(await join('Eve')).id);
  });
  await salon({}, async ({ join }) => { for (let i = 0; i < 8; i++) await join('J' + i); ok('9e joueur refusé', (await join('J9')).got[0].t === 'full'); });
  await salon({}, async ({ join }) => { const a = await join('Ana'), b = await join('Bob'); for (let i = 0; i < 100; i++) say(a, { t: 'state', s: { i } }); await wait(100); ok('jeu normal jamais coupé (100 positions d\'un coup)', last(b, 'state')?.s.i === 99 && a.code === null);
    for (let i = 0; i < 3000; i++) say(a, { t: 'state', s: { i } }); await wait(200); ok('inondation : joueur déconnecté, les autres restent', a.code === 1008 && b.code === null, a.code); });
  await salon({ beat: 80 }, async ({ join }) => { const a = await join('Ana'), b = await join('Bob', 'A', { autoPong: false }); await wait(400); ok('joueur disparu retiré du salon', last(a, 'leave')?.id === b.id && a.code === null); });
  console.log(failed ? `\n${failed} échec(s)` : '\nTout passe'); process.exit(failed ? 1 : 0);
})();
