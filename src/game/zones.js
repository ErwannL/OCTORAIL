// Règles locales des capacités : certains endroits empêchent sprint / saut, avec une raison qui a du sens dans le monde.
// Pensé pour s'étendre aux mondes suivants (Archipel : gravité faible, Entrailles : air toxique…).
import { sectorIndex } from '../world/biomes.js';
import { t } from '../i18n.js';

export function zoneRules({ x, z, temp, inTunnel, nearTown, inHub }) {
  const r = {};
  if (inHub) return r;
  const sec = sectorIndex(x, z), R = Math.hypot(x, z);
  if (inTunnel) r.jump = t('zone.tunnelJump');
  if (sec === 5 && R > 140) r.sprint = t('zone.coldSprint');
  if (temp < 35) r.sprint = t('zone.shiverSprint');
  if (nearTown) r.spring = t('zone.townSpring');
  // mondes à venir
  if (sec === 2 && R > 230) { r.jumpMul = 1.8; r.label = t('zone.lowGrav'); }
  if (sec === 7 && R > 230) r.sprint = t('zone.toxicSprint');
  if (sec === 3 && R > 230) r.spring = t('zone.timeSpring');
  return r;
}
