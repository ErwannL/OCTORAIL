// Test de la mise à jour d'OCTORAIL.exe (desktop/maj.cjs) avec un faux GitHub en mémoire : node tools/maj-test.cjs
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { createHash, randomBytes } = require('node:crypto'), { EventEmitter } = require('node:events');
const { createUpdater, readManifest } = require('../desktop/maj.cjs');
const sha = b => createHash('sha256').update(b).digest('hex');
const fakeExe = (v, size = 3e6) => { const b = randomBytes(size); Buffer.from(`\0ProductName\0\0OCTORAIL\0\0ProductVersion\0${v}\0`, 'utf16le').copy(b, 5000); return b; };
const URL_ = 'https://github.com/ErwannL/OCTORAIL/raw/' + 'a'.repeat(40) + '/release/OCTORAIL.exe', NEW = fakeExe('1.0.49'), OLD = fakeExe('1.0.48');
const good = { version: '1.0.49', url: URL_, size: NEW.length, sha256: sha(NEW) };
let failed = 0; const ok = (n, c, d = '') => { console.log((c ? '✔ ' : '✖ ') + n + (c ? '' : '  → ' + d)); if (!c) failed++; };

// faux réseau : `cut` coupe le premier téléchargement après n octets, `stall` le laisse muet, `body` remplace l'exe servi
function net({ manifest = good, cut = 0, stall = false, body = NEW } = {}) {
  const calls = [];
  const f = async (url, o = {}) => {
    calls.push({ url, range: o.headers?.range });
    if (url.endsWith('version.json')) return manifest === 'down' ? Promise.reject(new Error('hors ligne')) : new Response(JSON.stringify(manifest));
    const from = o.headers?.range ? +/bytes=(\d+)-/.exec(o.headers.range)[1] : 0, first = calls.filter(c => !c.url.endsWith('.json')).length === 1;
    const end = first && (cut || stall) ? from + (cut || 1000) : body.length; let i = from;
    const stream = new ReadableStream({ pull(c) {
      if (i >= end) { if (end === body.length) return c.close(); if (stall) return new Promise((_, no) => o.signal.addEventListener('abort', () => no(new Error('muet')))); return c.error(new Error('coupure')); }
      c.enqueue(new Uint8Array(body.subarray(i, Math.min(end, i += 65536)))); } });
    return new Response(stream, { status: from ? 206 : 200 });
  };
  return Object.assign(f, { calls });
}
async function run(name, { files = { 'OCTORAIL.exe': OLD }, exe = 'OCTORAIL.exe', fetch = net(), spawnFails = false, current = '1.0.48', idle = 300, sealed = false, replaced } = {}, check) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'maj-')), dir = path.join(root, 'jeu'), spare = path.join(root, 'dl'); fs.mkdirSync(dir); fs.mkdirSync(spare);
  for (const [f, b] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), b);
  const launched = [], ev = [], openSync = fs.openSync; let env;
  if (sealed) fs.openSync = (f, ...a) => { if (String(f).startsWith(dir) && a[0] === 'a') throw Object.assign(new Error('protégé'), { code: 'EACCES' }); return openSync(f, ...a); };   // dossier interdit en écriture
  const u = createUpdater({ fetch, current, exe: path.join(dir, exe), spare, replaced: replaced && path.join(dir, replaced), pause: 5, idle, onLaunched: d => ev.push(d), onLaunchFailed: () => ev.push('failed'),
    run: (f, args, o) => { const p = new EventEmitter(); p.unref = () => {}; launched.push(f); env = o.env; setImmediate(() => spawnFails ? p.emit('error', new Error('bloqué')) : p.emit('spawn')); return p; } });
  await u.check(); const ls = d => fs.readdirSync(d).sort().join(), is = (f, b, d = dir) => { try { return fs.readFileSync(path.join(d, f)).equals(b); } catch { return false; } };
  try { await check({ u, dir, spare, launched: launched.map(f => path.relative(root, f)), ls, is, ev, env: () => env, calls: fetch.calls, go: async () => { await u.go(); return launched.map(f => path.relative(root, f)); } }); } catch (e) { ok(name, false, e.stack); }
  fs.openSync = openSync; fs.rmSync(root, { recursive: true });
}
(async () => {
  const bad = o => readManifest({ ...good, ...o }) === null;
  ok('fiche complète acceptée', readManifest(good) !== null);
  ok('fiche sans empreinte refusée', bad({ sha256: undefined })); ok('empreinte malformée refusée', bad({ sha256: 'x' }));
  ok('autre site refusé', bad({ url: 'https://exemple.fr/OCTORAIL.exe' })); ok('autre dépôt refusé', bad({ url: URL_.replace('ErwannL', 'Autre') })); ok('chemin détourné refusé', bad({ url: 'https://github.com/ErwannL/OCTORAIL/raw/../../Autre/x/raw/a/OCTORAIL.exe' }));
  ok('http simple refusé', bad({ url: URL_.replace('https', 'http') })); ok('taille absurde refusée', bad({ size: 12 }));

  await run('normal', {}, async t => {
    process.env.OCTO_FAKE_VERSION = '1.0.1';
    ok('mise à jour proposée', t.u.state.available && t.u.state.latest === '1.0.49'); const l = await t.go();
    ok('nouvel exe téléchargé à côté, puis lancé', l.join() === 'jeu/OCTORAIL-maj.exe' && t.is('OCTORAIL-maj.exe', NEW) && t.is('OCTORAIL.exe', OLD), l + ' ' + t.ls(t.dir));
    ok('l\'ancienne version se ferme après le lancement', t.ev.join() === 'false,true', t.ev);
    ok('la nouvelle connaît l\'ancien exe et sa vraie version', t.env().OCTO_ANCIEN === path.join(t.dir, 'OCTORAIL.exe') && !('OCTO_FAKE_VERSION' in t.env())); delete process.env.OCTO_FAKE_VERSION; });
  await run('à jour', { current: '1.0.49' }, async t => { ok('rien à proposer quand on est à jour', !t.u.state.available); ok('rien ne se lance', !(await t.go()).length); });
  await run('hors ligne', { fetch: net({ manifest: 'down' }) }, async t => ok('hors ligne : on joue', !t.u.state.available));
  await run('sans empreinte', { fetch: net({ manifest: { version: '1.0.49', url: URL_ } }) }, async t => ok('fiche sans empreinte : ignorée', !t.u.state.available && !(await t.go()).length));
  await run('coupure', { fetch: net({ cut: 1e6 }) }, async t => { const l = await t.go(); const dl = t.calls.filter(c => c.url === URL_);
    ok('coupure : reprise là où elle s\'est arrêtée', l.length === 1 && dl.length === 2 && +dl[1].range?.match(/\d+/)[0] >= 1e6 - 65536 && t.is('OCTORAIL-maj.exe', NEW), JSON.stringify(dl)); });
  await run('muet', { fetch: net({ stall: true }) }, async t => { const l = await t.go(); ok('réseau muet : nouvelle tentative', l.length === 1 && t.is('OCTORAIL-maj.exe', NEW)); });
  const evil = Buffer.from(NEW); evil[9] ^= 1;
  await run('modifié', { fetch: net({ body: evil }) }, async t => { const l = await t.go(); ok('exe modifié : jamais lancé, effacé, ancien intact', !l.length && t.u.state.state === 'error' && t.u.state.error === 'hash' && t.ls(t.dir) === 'OCTORAIL.exe' && t.is('OCTORAIL.exe', OLD), l + JSON.stringify(t.u.state) + t.ls(t.dir)); });
  await run('trop long', { fetch: net({ body: Buffer.concat([NEW, NEW]) }) }, async t => { const l = await t.go(); ok('exe trop long : jamais lancé', !l.length && t.u.state.error === 'hash' && t.ls(t.dir) === 'OCTORAIL.exe', t.ls(t.dir)); });
  await run('déjà là', { files: { 'OCTORAIL-1.0.48.exe': OLD, 'OCTORAIL.exe': NEW }, exe: 'OCTORAIL-1.0.48.exe' }, async t => { const l = await t.go(); ok('déjà téléchargé : lancé sans retélécharger', l.join() === 'jeu/OCTORAIL.exe' && !t.calls.some(c => c.url === URL_)); });
  await run('lancé du téléchargement', { files: { 'OCTORAIL-maj.exe': OLD }, exe: 'OCTORAIL-maj.exe' }, async t => { const l = await t.go(); ok('exe ouvert jamais écrasé', l.join() === 'jeu/OCTORAIL-maj2.exe' && t.is('OCTORAIL-maj.exe', OLD) && t.is('OCTORAIL-maj2.exe', NEW)); });
  await run('protégé', { sealed: true }, async t => { const l = await t.go(); ok('dossier protégé : passe par Téléchargements', l.join() === 'dl/OCTORAIL-maj.exe' && t.is('OCTORAIL-maj.exe', NEW, t.spare) && t.is('OCTORAIL.exe', OLD), l + JSON.stringify(t.u.state)); });
  await run('lancement refusé', { spawnFails: true }, async t => { await t.go(); ok('lancement refusé : message, le jeu reste ouvert', t.u.state.error === 'launch' && t.ev.join() === 'false,failed', JSON.stringify(t.u.state) + t.ev); });
  const down = () => net({ manifest: 'down' }), V47 = fakeExe('1.0.47'), tidy = (name, files, exe, want, o = {}) => run(name, { files, exe, fetch: down(), ...o }, async t => { await t.u.tidy();
    ok('ménage : ' + name, t.ls(t.dir) === Object.keys(want).sort().join() && Object.entries(want).every(([f, b]) => t.is(f, b)), t.ls(t.dir)); });
  await tidy('la nouvelle version remplace celle du joueur', { 'OCTORAIL.exe': V47, 'OCTORAIL-maj.exe': OLD, 'OCTORAIL-1.0.47.part': 'x', 'autre.exe': Buffer.from('x') }, 'OCTORAIL-maj.exe', { 'OCTORAIL.exe': OLD, 'OCTORAIL-maj.exe': OLD, 'autre.exe': Buffer.from('x') });
  await tidy('même s\'il l\'a renommée', { 'OCTORAIL (1).exe': V47, 'OCTORAIL-maj.exe': OLD }, 'OCTORAIL-maj.exe', { 'OCTORAIL (1).exe': OLD, 'OCTORAIL-maj.exe': OLD }, { replaced: 'OCTORAIL (1).exe' });
  await tidy('puis le téléchargement est effacé', { 'OCTORAIL.exe': OLD, 'OCTORAIL-maj.exe': OLD }, 'OCTORAIL.exe', { 'OCTORAIL.exe': OLD });
  await tidy('passage depuis la 1.0.47', { 'OCTORAIL.exe': V47, 'OCTORAIL-1.0.48.exe': OLD }, 'OCTORAIL-1.0.48.exe', { 'OCTORAIL.exe': OLD, 'OCTORAIL-1.0.48.exe': OLD });
  await tidy('puis le fichier laissé par la 1.0.47 est effacé', { 'OCTORAIL.exe': OLD, 'OCTORAIL-1.0.48.exe': OLD }, 'OCTORAIL.exe', { 'OCTORAIL.exe': OLD });
  await tidy('un exe différent du même nom est laissé', { 'OCTORAIL.exe': OLD, 'OCTORAIL-1.0.48.exe': V47 }, 'OCTORAIL.exe', { 'OCTORAIL.exe': OLD, 'OCTORAIL-1.0.48.exe': V47 });
  await tidy('une version plus récente est laissée', { 'OCTORAIL.exe': NEW, 'OCTORAIL-maj.exe': OLD }, 'OCTORAIL-maj.exe', { 'OCTORAIL.exe': NEW, 'OCTORAIL-maj.exe': OLD });
  await tidy('un fichier inconnu est laissé', { 'OCTORAIL.exe': Buffer.from('autre programme'), 'OCTORAIL-maj.exe': OLD }, 'OCTORAIL-maj.exe', { 'OCTORAIL.exe': Buffer.from('autre programme'), 'OCTORAIL-maj.exe': OLD });
  await tidy('exe ordinaire : rien ne bouge', { 'OCTORAIL.exe': V47, 'copie.exe': OLD }, 'copie.exe', { 'OCTORAIL.exe': V47, 'copie.exe': OLD });
  console.log(failed ? `\n${failed} échec(s)` : '\nTout passe'); process.exit(failed ? 1 : 0);
})();
