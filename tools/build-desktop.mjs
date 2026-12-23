// Construit release/OCTORAIL.exe : application de bureau Electron (portable, un seul .exe), sans terminal.
// Prérequis : un dossier outils avec electron + electron-builder installés (OUTILS=/tmp/elec par défaut).
import { execSync } from 'node:child_process';
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const VERSION = process.env.OCTO_VERSION || '1.0.47';
const TOOLS = process.env.OUTILS || '/tmp/elec', STAGE = join(TOOLS, 'app'), ROOT = process.cwd();
const sh = (c, cwd = ROOT) => execSync(c, { stdio: 'inherit', cwd });
sh('npx vite build');
rmSync(STAGE, { recursive: true, force: true }); mkdirSync(STAGE, { recursive: true });
cpSync('desktop/main.cjs', join(STAGE, 'main.cjs'));
if (existsSync('desktop/icon.png')) cpSync('desktop/icon.png', join(STAGE, 'icon.png'));
cpSync('dist', join(STAGE, 'game'), { recursive: true });
cpSync('node_modules/ws', join(STAGE, 'node_modules/ws'), { recursive: true });
writeFileSync(join(STAGE, 'package.json'), JSON.stringify({ name: 'octorail', productName: 'OCTORAIL', version: VERSION, description: 'OCTORAIL — huit voies, huit mondes', author: 'OCTORAIL', main: 'main.cjs', dependencies: { ws: JSON.parse(readFileSync('node_modules/ws/package.json', 'utf8')).version } }, null, 1));
cpSync('desktop/icon.ico', join(TOOLS, 'icon.ico'));
// config JS : afterPack pose l'icône OCTORAIL dans l'exe de l'application (resedit, sans Wine) avant l'empaquetage portable
writeFileSync(join(TOOLS, 'builder.config.cjs'), `const path = require('path'), fs = require('fs');
module.exports = { ...${JSON.stringify({
  appId: 'com.octorail.game', productName: 'OCTORAIL', electronVersion: '33.2.1',
  directories: { app: STAGE, output: join(TOOLS, 'out') }, npmRebuild: false, asar: true,
  win: { target: [{ target: 'portable', arch: ['x64'] }], signAndEditExecutable: false, icon: join(TOOLS, 'icon.ico') },
  portable: { artifactName: 'OCTORAIL.exe' },
}, null, 1)},
  afterPack: async (ctx) => {
    const ResEdit = require('resedit'); const exe = path.join(ctx.appOutDir, 'OCTORAIL.exe');
    const data = fs.readFileSync(exe); const res = ResEdit.NtExecutableResource.from(ResEdit.NtExecutable.from(data, { ignoreCert: true }));
    const exeObj = ResEdit.NtExecutable.from(data, { ignoreCert: true }); const rs = ResEdit.NtExecutableResource.from(exeObj);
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
sh(`npx electron-builder --win --config ${join(TOOLS, 'builder.config.cjs')}`, TOOLS);
mkdirSync('release', { recursive: true });
cpSync(join(TOOLS, 'out', 'OCTORAIL.exe'), 'release/OCTORAIL.exe');
writeFileSync('release/version.json', JSON.stringify({ version: VERSION, url: 'https://github.com/ErwannL/OCTORAIL/raw/claude/vigilant-gates-gz038s/release/OCTORAIL.exe' }, null, 1));
console.log('OK -> release/OCTORAIL.exe ; version dossier (Steam) : ' + join(TOOLS, 'out', 'win-unpacked'));
