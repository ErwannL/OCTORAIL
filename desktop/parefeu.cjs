// Bouton « Autoriser mes amis » : ouvre le pare-feu Windows au jeu, sur tous les réseaux (Hamachi est « public »).
// Une question de Windows fermée ou refusée laisse une règle de blocage, qui l'emporte sur toute autorisation : on l'efface d'abord.
const fs = require('node:fs'), { execFile } = require('node:child_process');
function script(exe, { tool = 'netsh advfirewall firewall', elevate = true, after = '' } = {}) {
  let long = exe; try { long = fs.realpathSync.native(exe); } catch {}   // C:\Users\ERWAN~1\… : Windows a pu noter l'une ou l'autre forme
  const rules = [...new Set([long, exe])].map(p => `delete rule name=all program="${p}"`).concat('delete rule name=OCTORAIL', 'delete rule name=OCTORAIL-app', `add rule name=OCTORAIL dir=in action=allow program="${long}" profile=any`);
  const cmd = '/c ' + rules.map(r => `${tool} ${r}${after}`).join(' & ');
  return `$p = Start-Process cmd ${elevate ? '-Verb RunAs ' : ''}-WindowStyle Hidden -Wait -PassThru -ArgumentList '${cmd.replace(/'/g, "''")}'; exit $p.ExitCode`;
}
const allowFriends = (exe, o) => new Promise(r => execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', script(exe, o)], { windowsHide: true }, e => r({ ok: !e, err: e ? String(e.message).slice(0, 200) : null })));
module.exports = { allowFriends, script };
