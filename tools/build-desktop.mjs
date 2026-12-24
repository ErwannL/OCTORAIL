// Construit release/OCTORAIL.exe : application de bureau Electron (portable, un seul .exe), sans terminal. Marche sous Linux, sans Wine.
// Prérequis : un dossier outils (OUTILS=/tmp/elec par défaut) avec `npm i electron-builder@26 resedit@1`.
// La version est celle de package.json. Ensuite, voir docs/PUBLIER.md.
import { execSync } from 'node:child_process';
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const ELECTRON = '45.8.2';   // les 3 dernières versions majeures reçoivent les correctifs de sécurité de Chromium
const { version: VERSION } = JSON.parse(readFileSync('package.json', 'utf8'));
const TOOLS = process.env.OUTILS || '/tmp/elec', STAGE = join(TOOLS, 'app'), ROOT = process.cwd();
const sh = (c, cwd = ROOT) => execSync(c, { stdio: 'inherit', cwd });
sh('npx vite build');
rmSync(STAGE, { recursive: true, force: true }); mkdirSync(STAGE, { recursive: true });
for (const f of ['desktop/demarrage.mjs', 'desktop/main.cjs', 'desktop/maj.cjs', 'desktop/parefeu.cjs', 'server/salon.cjs', 'desktop/icon.png']) cpSync(f, join(STAGE, f.split('/').pop()));
cpSync('dist', join(STAGE, 'game'), { recursive: true });
cpSync('node_modules/ws', join(STAGE, 'node_modules/ws'), { recursive: true });
// avis exigés par les licences des bibliothèques embarquées (ceux d'Electron et de Chromium sont ajoutés par electron-builder)
const notice = ['three', 'ws', '@fontsource/rye', '@fontsource/chakra-petch'].map(n => `${n} ${JSON.parse(readFileSync(`node_modules/${n}/package.json`, 'utf8')).version}\n\n${readFileSync(`node_modules/${n}/LICENSE`, 'utf8').trim()}\n`).join('\n----------\n\n');
writeFileSync(join(STAGE, 'LICENCES-TIERCES.txt'), notice); cpSync('LICENSE', join(STAGE, 'LICENSE'));
writeFileSync(join(STAGE, 'package.json'), JSON.stringify({ name: 'octorail', productName: 'OCTORAIL', version: VERSION, description: 'OCTORAIL — huit voies, huit mondes', author: 'OCTORAIL', main: 'demarrage.mjs', dependencies: { ws: JSON.parse(readFileSync('node_modules/ws/package.json', 'utf8')).version } }, null, 1));
cpSync('desktop/icon.ico', join(TOOLS, 'icon.ico'));
// notre lanceur à la place de celui d'electron-builder
cpSync('desktop/lanceur.nsi', join(TOOLS, 'node_modules/app-builder-lib/templates/nsis/portable.nsi'));
// config JS : afterPack pose l'icône OCTORAIL dans l'exe de l'application (resedit, sans Wine) avant l'empaquetage portable
writeFileSync(join(TOOLS, 'builder.config.cjs'), `const path = require('path'), fs = require('fs');
module.exports = { ...${JSON.stringify({
  appId: 'com.octorail.game', productName: 'OCTORAIL', electronVersion: ELECTRON,
  directories: { app: STAGE, output: join(TOOLS, 'out') }, npmRebuild: false, asar: true,
  compression: 'maximum', electronLanguages: ['fr', 'en-US'],   // GitHub refuse les fichiers de plus de 100 Mio
  win: { target: [{ target: 'portable', arch: ['x64'] }], signAndEditExecutable: false, icon: join(TOOLS, 'icon.ico') },
  portable: { artifactName: 'OCTORAIL.exe', unpackDirName: 'OCTORAIL-jeu' },
  // (dossier fixe : l'autorisation du pare-feu Windows, liée au chemin, survit aux mises à jour)
  // l'exe ne peut pas servir à exécuter autre chose que le jeu
  electronFuses: { runAsNode: false, enableNodeOptionsEnvironmentVariable: false, enableNodeCliInspectArguments: false, onlyLoadAppFromAsar: true },
}, null, 1)},
  afterPack: async (ctx) => {
    const ResEdit = require('resedit'); const exe = path.join(ctx.appOutDir, 'OCTORAIL.exe');
    const exeObj = ResEdit.NtExecutable.from(fs.readFileSync(exe), { ignoreCert: true }), rs = ResEdit.NtExecutableResource.from(exeObj);
    const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'icon.ico')));
    const groups = ResEdit.Resource.IconGroupEntry.fromEntries(rs.entries);
    const gid = groups.length ? groups[0].id : 1, lang = groups.length ? groups[0].lang : 1033;
    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(rs.entries, gid, lang, ico.icons.map(i => i.data));
    const vi = ResEdit.Resource.VersionInfo.fromEntries(rs.entries)[0];
    if (vi) { vi.setStringValues({ lang: 1033, codepage: 1200 }, { ProductName: 'OCTORAIL', FileDescription: 'OCTORAIL', CompanyName: 'OCTORAIL', LegalCopyright: 'OCTORAIL' }); vi.outputToResourceEntries(rs.entries); }
    rs.outputResource(exeObj); fs.writeFileSync(exe, Buffer.from(exeObj.generate()));
    console.log('  • icône OCTORAIL posée sur', exe);
  },
};`);
sh(`npx electron-builder --win --publish never --config ${join(TOOLS, 'builder.config.cjs')}`, TOOLS);
mkdirSync('release', { recursive: true });
cpSync(join(TOOLS, 'out', 'OCTORAIL.exe'), 'release/OCTORAIL.exe');
console.log(`OK -> release/OCTORAIL.exe ${VERSION} ; version dossier (Steam) : ${join(TOOLS, 'out', 'win-unpacked')}`);
console.log('Reste : commiter l\'exe, puis `node tools/version-json.mjs`.');
