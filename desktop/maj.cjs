// Mise à jour d'OCTORAIL.exe : lit release/version.json sur le dépôt public, télécharge le nouvel exe à côté de celui du
// joueur, vérifie son empreinte SHA-256 et le lance. Rien n'est lancé si l'empreinte ne correspond pas.
// Windows interdit d'écraser ou de renommer un exe ouvert : c'est donc la nouvelle version qui, une fois l'ancienne
// fermée, prend la place du fichier que le joueur a l'habitude de lancer (tidy).
const fs = require('node:fs'), path = require('node:path'), { createHash } = require('node:crypto'), { spawn } = require('node:child_process');

const REPO = 'ErwannL/OCTORAIL', BRANCH = 'claude/vigilant-gates-gz038s';
const EXE_URL = new RegExp(`^https://github\\.com/${REPO}/(raw|releases/download)/[\\w./-]+/OCTORAIL\\.exe$`);
const NAMES = ['OCTORAIL-maj.exe', 'OCTORAIL-maj2.exe'];   // noms des exe téléchargés ; le 2e sert si le joueur a lancé le 1er
const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
const wait = ms => new Promise(r => setTimeout(r, ms));
const fail = (code, detail) => Object.assign(new Error(detail || code), { code });

const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
// version.json reçu d'internet : tout ou rien (sans empreinte valide, aucune mise à jour n'est proposée)
function readManifest(v) {
  const ok = v && /^\d+\.\d+\.\d+$/.test(v.version) && /^[0-9a-f]{64}$/.test(v.sha256) && Number.isInteger(v.size) && v.size > 1e6 && v.size < 1e9 && EXE_URL.test(v.url) && !v.url.includes('..');
  return ok ? { version: v.version, url: v.url, sha256: v.sha256, size: v.size } : null;
}
// version écrite dans un OCTORAIL.exe (ressource Windows « ProductVersion »), null si ce n'est pas lui
function exeVersion(file) {
  let fd; try {
    fd = fs.openSync(file, 'r'); const b = Buffer.alloc(2 << 20), s = b.toString('utf16le', 0, fs.readSync(fd, b, 0, b.length, 0) & ~1);
    return s.includes('ProductName\0\0OCTORAIL\0') || s.includes('ProductName\0OCTORAIL\0') ? /ProductVersion\0+(\d+\.\d+\.\d+)\0/.exec(s)?.[1] ?? null : null;
  } catch { return null; } finally { if (fd !== undefined) fs.closeSync(fd); }
}
async function sha256(file) { const h = createHash('sha256'); for await (const c of fs.createReadStream(file)) h.update(c); return h.digest('hex'); }
const matches = async (file, m) => { try { return fs.statSync(file).size === m.size && await sha256(file) === m.sha256; } catch { return false; } };
const identical = async (a, b) => { try { return fs.statSync(a).size === fs.statSync(b).size && await sha256(a) === await sha256(b); } catch { return false; } };
// l'antivirus garde souvent un exe tout neuf quelques instants : on insiste avant d'abandonner
async function rename(a, b) { for (let i = 0; ; i++) { try { return fs.renameSync(a, b); } catch (e) { if (i > 12 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e; await wait(400); } } }

// télécharge dans `part` ; reprend un téléchargement interrompu ; `idle` = silence maximal du réseau
async function download(fetch, m, part, onProgress, idle = 30000) {
  let have = 0, hash = createHash('sha256');
  try { if (fs.statSync(part).size < m.size) for await (const c of fs.createReadStream(part)) { hash.update(c); have += c.length; } } catch {}
  const ctl = new AbortController(); let timer; const alive = () => { clearTimeout(timer); timer = setTimeout(() => ctl.abort(), idle); }; alive();
  let out;
  try {
    const res = await fetch(m.url, { signal: ctl.signal, cache: 'no-store', headers: have ? { range: `bytes=${have}-` } : {} });
    if (!res.ok) { if (res.status === 416) fs.rmSync(part, { force: true }); throw fail('network', 'HTTP ' + res.status); }
    if (have && res.status !== 206) { have = 0; hash = createHash('sha256'); }
    out = fs.openSync(part, have ? 'a' : 'w');
    const rd = res.body.getReader();
    for (;;) {
      const { done, value } = await rd.read(); if (done) break; alive();
      have += value.length; if (have > m.size) { ctl.abort(); throw fail('hash'); }
      hash.update(value); fs.writeSync(out, value); onProgress(have / m.size);
    }
    fs.fsyncSync(out);
  } catch (e) {
    if (e.code === 'hash') { if (out !== undefined) { fs.closeSync(out); out = undefined; } fs.rmSync(part, { force: true }); throw e; }
    throw e.code === 'ENOSPC' ? fail('disk') : ['EACCES', 'EPERM', 'EROFS', 'EBUSY'].includes(e.code) ? fail('write', e.message) : fail('network', e.message);
  } finally { clearTimeout(timer); if (out !== undefined) fs.closeSync(out); }
  if (have < m.size) throw fail('network', 'coupure');   // le morceau reçu reste, la prochaine tentative le complète
  if (hash.digest('hex') !== m.sha256) { fs.rmSync(part, { force: true }); throw fail('hash'); }
}

// exe : fichier lancé par le joueur ; spare : dossier de secours si le sien est protégé en écriture
function createUpdater({ fetch, current, exe, spare, branch = BRANCH, args = [], replaced, onLaunched = () => {}, onLaunchFailed = () => {}, log = () => {}, run = spawn, pause = 2500, idle }) {
  const state = { available: false, current, latest: null, state: 'idle', progress: 0, error: null };
  const url = `https://raw.githubusercontent.com/${REPO}/${/^[\w./-]+$/.test(branch) && !branch.includes('..') ? branch : BRANCH}/release/version.json`;
  let manifest = null, checking = null;
  const dir = () => path.dirname(exe);

  const check = () => checking ??= (async () => {
    try {
      const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
      const m = readManifest(await r.json()); if (!m) throw new Error('version.json incomplet');
      if (newer(m.version, current)) { manifest = m; Object.assign(state, { available: true, latest: m.version }); }
      return true;
    } catch (e) { log('mise à jour : vérification impossible, ' + e.message); return false; }   // hors ligne : on joue quand même
  })();

  async function launch(file) {
    const { OCTO_FAKE_VERSION, ...env } = process.env;   // essai fini : la nouvelle version ne doit pas se croire ancienne
    await new Promise((res, rej) => {
      const p = run(file, ['--maj', ...args], { detached: true, stdio: 'ignore', cwd: path.dirname(file), env: { ...env, OCTO_ANCIEN: NAMES.includes(path.basename(exe)) && replaced ? replaced : exe } });
      p.once('error', rej); p.once('spawn', () => { p.unref(); res(); });
    }).catch(e => { throw fail('launch', e.message); });
  }
  async function get() {
    const known = [path.join(dir(), 'OCTORAIL.exe'), ...[dir(), spare].flatMap(d => NAMES.map(n => path.join(d, n)))];
    for (const f of known) if (!same(f, exe) && await matches(f, manifest)) return f;   // déjà téléchargé
    for (const where of [dir(), spare]) {
      const part = path.join(where, `OCTORAIL-${manifest.version}.part`);
      try { fs.closeSync(fs.openSync(part, 'a')); } catch (e) { log(`mise à jour : ${where} protégé en écriture (${e.code})`); continue; }
      for (let i = 1; ; i++) {
        try { await download(fetch, manifest, part, p => { state.progress = Math.min(0.99, p); }, idle); break; }
        catch (e) { log(`mise à jour : essai ${i}, ${e.code} ${e.message}`); if (i >= 4 || !['network', 'hash'].includes(e.code)) throw e; await wait(pause * i); }
      }
      const file = path.join(where, NAMES.find(n => !same(path.join(where, n), exe))); await rename(part, file); return file;
    }
    throw fail('write');
  }
  async function go() {
    if (!manifest || ['downloading', 'restarting'].includes(state.state)) return;
    Object.assign(state, { state: 'downloading', progress: 0, error: null });
    try {
      const file = await get(); Object.assign(state, { progress: 1, state: 'restarting' });
      onLaunched(false); await launch(file); log('mise à jour : ' + path.basename(file) + ' lancé'); onLaunched(true);
    } catch (e) { log(`mise à jour : échec, ${e.code} ${e.message}`); if (state.state === 'restarting') onLaunchFailed(); Object.assign(state, { state: 'error', error: e.code && /^[a-z]+$/.test(e.code) ? e.code : 'write' }); }
  }
  // ménage, quelques secondes après le démarrage : la version téléchargée se copie à la place de celle que le joueur lance
  // (son raccourci reste bon), puis, une fois lancée de là, efface le téléchargement
  async function tidy() {
    const main = [replaced, path.join(dir(), 'OCTORAIL.exe')].find(f => f && !same(f, exe) && !NAMES.includes(path.basename(f)) && newer(current, exeVersion(f) || current));
    const fresh = NAMES.includes(path.basename(exe)) || path.basename(exe) === `OCTORAIL-${current}.exe`;   // 2e forme : téléchargée par la 1.0.47 ou avant
    if (fresh && main) try {
      const tmp = path.join(path.dirname(main), `OCTORAIL-${current}.part`); await fs.promises.copyFile(exe, tmp); await rename(tmp, main); log('ménage : ' + path.basename(main) + ' est maintenant à jour');
    } catch (e) { log('ménage : ' + e.message); }
    let files = []; try { files = fs.readdirSync(dir()); } catch {}
    for (const f of files) {
      const file = path.join(dir(), f), v = /^OCTORAIL-(\d+\.\d+\.\d+)\.part$/.exec(f)?.[1] || (NAMES.includes(f) && !same(file, exe) && exeVersion(file));
      const twin = f === `OCTORAIL-${current}.exe` && path.basename(exe) === 'OCTORAIL.exe' && await identical(file, exe);   // copie laissée par la 1.0.47
      if (twin || (v && !newer(v, current))) try { fs.rmSync(file); } catch {}
    }
  }
  return { state, check, go, tidy, exe };
}
module.exports = { createUpdater, readManifest, newer, exeVersion, download, EXE_URL };
