// Écrit release/version.json, que lisent les jeux installés : version, adresse, taille et empreinte de l'exe.
// À lancer après avoir commité release/OCTORAIL.exe : l'adresse vise ce commit précis, donc GitHub ne peut pas servir
// l'ancien exe gardé en cache avec la nouvelle fiche. `--check` vérifie la fiche sans rien écrire.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const { exeVersion, readManifest } = createRequire(import.meta.url)('../desktop/maj.cjs');
const EXE = 'release/OCTORAIL.exe', FICHE = 'release/version.json';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const stop = m => { console.error('✖ ' + m); process.exit(1); };

const data = readFileSync(EXE), sha256 = createHash('sha256').update(data).digest('hex'), version = exeVersion(EXE), { version: attendue } = JSON.parse(readFileSync('package.json', 'utf8'));
if (version !== attendue) stop(`l'exe est en ${version}, package.json en ${attendue} : relancer tools/build-desktop.mjs`);
if (process.argv.includes('--check')) {
  const m = readManifest(JSON.parse(readFileSync(FICHE, 'utf8')));
  if (!m) stop('version.json incomplet : les jeux installés l\'ignoreraient');
  if (m.version !== version || m.sha256 !== sha256 || m.size !== data.length) stop('version.json ne correspond pas à l\'exe');
  const commit = /\/raw\/([0-9a-f]{40})\//.exec(m.url)?.[1]; if (!commit) stop('l\'adresse ne vise pas un commit');
  if (git('rev-parse', `${commit}:${EXE}`) !== git('hash-object', EXE)) stop('le commit visé contient un autre exe');
  console.log(`✔ ${version}, ${data.length} octets, ${sha256}`); process.exit(0);
}
if (git('status', '--porcelain', '--', EXE)) stop('commiter release/OCTORAIL.exe d\'abord');
const commit = git('log', '-1', '--format=%H', '--', EXE);
writeFileSync(FICHE, JSON.stringify({ version, url: `https://github.com/ErwannL/OCTORAIL/raw/${commit}/${EXE}`, size: data.length, sha256 }, null, 1) + '\n');
console.log(`✔ ${FICHE} : ${version}, commit ${commit.slice(0, 7)}. À commiter puis à pousser.`);
