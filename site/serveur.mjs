// Site de téléchargement d'OCTORAIL : une page + l'exe. Node 18+, aucune dépendance, rien à compiler.
// Usage : node site/serveur.mjs          (PORT=8080 par défaut, HOST=0.0.0.0, RELEASE=dossier de l'exe)
import { createServer } from 'node:http';
import { createReadStream, readFileSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pipeline } from 'node:stream';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = fileURLToPath(new URL('.', import.meta.url)), PORT = +(process.env.PORT || 8080), HOST = process.env.HOST || '0.0.0.0';
const RELEASE = process.env.RELEASE || join(ICI, '..', 'release'), EXE = join(RELEASE, 'OCTORAIL.exe');
const TYPES = { '.jpg': 'image/jpeg', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.exe': 'application/vnd.microsoft.portable-executable' };
// liste fermée : rien d'autre que ces fichiers n'est jamais servi
const FICHIERS = { '/OCTORAIL.exe': EXE, '/LISEZ-MOI.txt': join(RELEASE, 'LISEZ-MOI.txt'), '/icone.png': join(ICI, 'icone.png'), ...Object.fromEntries(['western', 'neon', 'gelure', 'colosse'].map(n => [`/img/${n}.jpg`, join(ICI, 'img', n + '.jpg')])) };

// version, taille et empreinte : recalculées seulement si l'exe change (mise à jour sans redémarrage)
let infos = null, cle = '', encours = null;
async function lireInfos() {
  const s = await stat(EXE), k = s.size + ':' + s.mtimeMs;
  if (k === cle) return infos;
  return encours ??= (async () => {
    try {
      const h = createHash('sha256'); for await (const c of createReadStream(EXE)) h.update(c);
      infos = { version: String(JSON.parse(readFileSync(join(RELEASE, 'version.json'), 'utf8')).version).replace(/[^\w.-]/g, ''), taille: s.size, sha256: h.digest('hex') }; cle = k; return infos;
    } finally { encours = null; }
  })();
}

const SECU = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" };
const texte = (res, code, msg, plus = {}) => { res.writeHead(code, { ...SECU, 'content-type': 'text/plain; charset=utf-8', ...plus }); res.end(msg); };

const srv = createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') return texte(res, 405, 'Méthode refusée', { allow: 'GET, HEAD' });
    const chemin = req.url.split('?')[0], tete = req.method === 'HEAD';
    if (chemin === '/ping') return texte(res, 200, 'ok');
    if (chemin === '/' || chemin === '/version.json') {
      const i = await lireInfos();
      if (chemin !== '/') { res.writeHead(200, { ...SECU, 'content-type': 'application/json', 'cache-control': 'no-cache' }); return res.end(tete ? undefined : JSON.stringify(i)); }
      const page = readFileSync(join(ICI, 'page.html'), 'utf8').replaceAll('{{version}}', i.version).replaceAll('{{taille}}', Math.round(i.taille / 1e6)).replaceAll('{{sha256}}', i.sha256);
      res.writeHead(200, { ...SECU, 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }); return res.end(tete ? undefined : page);
    }
    const f = Object.hasOwn(FICHIERS, chemin) && FICHIERS[chemin]; if (!f) return texte(res, 404, 'Page introuvable');
    const s = await stat(f), etag = `"${s.size.toString(16)}-${Math.round(s.mtimeMs).toString(16)}"`, exe = f === EXE;
    const h = { ...SECU, 'content-type': TYPES[extname(f)], etag, 'last-modified': s.mtime.toUTCString(), 'accept-ranges': 'bytes', 'cache-control': exe ? 'no-cache' : 'public, max-age=3600' };
    if (exe) h['content-disposition'] = 'attachment; filename="OCTORAIL.exe"';
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, h); return res.end(); }
    // reprise d'un téléchargement interrompu (Range), sauf si l'exe a changé entre-temps (If-Range)
    let a = 0, b = s.size - 1, code = 200; const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''), ir = req.headers['if-range'];
    if (m && (m[1] || m[2]) && (!ir || ir === etag || ir === h['last-modified'])) {
      if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); } else a = Math.max(0, s.size - +m[2]);
      if (a > b) return texte(res, 416, 'Plage invalide', { 'content-range': `bytes */${s.size}` });
      code = 206; h['content-range'] = `bytes ${a}-${b}/${s.size}`;
    }
    h['content-length'] = b - a + 1; res.writeHead(code, h); if (tete) return res.end();
    pipeline(createReadStream(f, { start: a, end: b }), res, () => {});   // flux : l'exe n'est jamais chargé en mémoire
  } catch (e) { console.error(e.message); if (!res.headersSent) texte(res, 503, 'Le jeu est momentanément indisponible, réessaie dans un instant.'); else res.destroy(); }
});
srv.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Le port ${PORT} est déjà pris : choisis-en un autre avec PORT=…` : e.message); process.exit(1); });
srv.listen(PORT, HOST, () => { console.log(`Site OCTORAIL : http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`); lireInfos().then(i => console.log(`OCTORAIL.exe ${i.version}, ${Math.round(i.taille / 1e6)} Mo`), e => console.error('Exe introuvable :', e.message)); });
