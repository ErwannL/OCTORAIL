// Marcheurs : les créatures au sol (lièvres, moutons, PNJ…) respectent les MÊMES obstacles que le joueur
// (VOX = géométrie réelle, PILLARS = troncs, COLLIDERS = boîtes posées à la main, corps des trains).
// VOX n'est construit qu'après la création des mondes (main.js) : tant qu'il est vide, tout est libre.
import { VOX } from '../world/voxcol.js';
import { COLLIDERS, PILLARS } from '../world/colliders.js';

let _terrain = null;
export function setWalkerTerrain(t) { _terrain = t; }
const gAt = (x, z) => (_terrain ? _terrain.heightAt(x, z) : 0);

// corps des trains : recalculés au plus une fois par ~frame (sinon N créatures × N trains)
let _bt = -1, _bodies = [];
const bodies = () => { const n = performance.now(); if (n - _bt > 25) { _bt = n; try { _bodies = COLLIDERS._bodies().slice(); } catch { _bodies = []; } } return _bodies; };

export const walkerReady = () => VOX.count > 0;

// mesure de debug (?debug) : nb d'échantillons où une créature a le corps dans un modèle
export const STATS = { on: false, n: 0, inside: 0, tgt: 0, tgtIn: 0, where: [], tags: {}, reset() { this.n = this.inside = this.tgt = this.tgtIn = 0; this.where.length = 0; this.tags = {}; } };
const T = (o) => (STATS.tags[o.tag || '?'] ||= { n: 0, inside: 0, tgt: 0, tgtIn: 0 });
if (typeof window !== 'undefined') window.__walk = STATS;
function sample(a, o) {
  if (!STATS.on || !walkerReady()) return; STATS.n++; const tg = T(o); tg.n++;
  const h = o.h ?? 1.6;
  if (VOX.solid(a.x, a.z, a.y + Math.min(0.45, h * 0.5), a.y + h, (o.r ?? 0.4) * 0.8)) { STATS.inside++; tg.inside++; if (STATS.where.length < 30) STATS.where.push([+a.x.toFixed(1), +a.y.toFixed(1), +a.z.toFixed(1), o.tag || '']); }
}

// Sol sous la créature : terrain, ou dessus d'un objet franchissable (≤ step au-dessus des pieds)
export function groundAt(x, z, feet = null, step = 0.45) {
  const g = gAt(x, z); if (!walkerReady() || feet === null) return g;
  return Math.max(g, VOX.floor(x, z, Math.max(feet, g), step));
}

// Le corps (cylindre de rayon r, de feet+step à feet+h) est-il libre en (x, z) ?
export function bodyFree(x, z, feet, r = 0.4, h = 1.6, o = {}) {
  if (!walkerReady()) return true;
  const step = Math.min(0.45, h * 0.5);
  if (VOX.solid(x, z, feet + step, feet + h, r)) return false;
  if (PILLARS.hit(x, z, r)) return false;
  if (COLLIDERS.blocked(x, feet + Math.min(0.5, h * 0.6), z, r)) return false;
  if (!o.ignoreTrains) for (const c of bodies()) if (feet < c.top && COLLIDERS._inside(c, x, z, r)) return false;
  return true;
}

// Cible de promenade acceptable (rejette l'intérieur des modèles)
export function spotFree(x, z, r = 0.4, h = 1.6) { const g = gAt(x, z); return bodyFree(x, z, groundAt(x, z, g + 0.3), r, h, { ignoreTrains: true }); }

const DEFL = [0, 0.52, -0.52, 1.05, -1.05, 1.57, -1.57];
// Un pas de (dx, dz) depuis a = {x, z, y} : renvoie true si on a bougé. Essaie ±30°, ±60°, ±90° si bloqué.
// o : { r, h, slope (montée max par mètre), step }. Met a.y (pieds) et a.blocked (nb de pas ratés d'affilée).
export function step(a, dx, dz, o = {}) { const r = _step(a, dx, dz, o); sample(a, o); return r; }
function _step(a, dx, dz, o) {
  const r = o.r ?? 0.4, h = o.h ?? 1.6, slope = o.slope ?? 1.2, stp = o.step ?? 0.45;
  const L = Math.hypot(dx, dz);
  if (a.y === undefined || !Number.isFinite(a.y)) a.y = groundAt(a.x, a.z, gAt(a.x, a.z) + 0.3, stp);
  if (L < 1e-5) { a.y = groundAt(a.x, a.z, a.y, stp); return false; }
  if (!walkerReady()) { a.x += dx; a.z += dz; a.y = gAt(a.x, a.z); a.blocked = 0; return true; }
  // déjà coincé dans un obstacle (apparition, train qui arrive) : on laisse sortir dans n'importe quelle direction
  const stuck = !bodyFree(a.x, a.z, a.y, r * 0.8, h, o);
  const base = Math.atan2(dx, dz);
  for (const d of DEFL) {
    const an = base + d, nx = a.x + Math.sin(an) * L, nz = a.z + Math.cos(an) * L;
    const ny = groundAt(nx, nz, a.y, stp);
    if (ny - a.y > stp + slope * L) continue; // trop raide
    if (!stuck && !bodyFree(nx, nz, ny, r, h, o)) continue;
    a.x = nx; a.z = nz; a.y = ny; a.blocked = 0; a.dir = an; return true;
  }
  a.blocked = (a.blocked || 0) + 1; a.y = groundAt(a.x, a.z, a.y, stp);
  return false;
}

// Suit une position scriptée (tx, tz) à vitesse bornée, en contournant ; s'arrête si la cible est dans un obstacle.
export function follow(a, tx, tz, dt, o = {}) {
  if (STATS.on && walkerReady()) { STATS.tgt++; const tg = T(o); tg.tgt++; const g = gAt(tx, tz); if (VOX.solid(tx, tz, g + Math.min(0.45, (o.h ?? 1.6) * 0.5), g + (o.h ?? 1.6), (o.r ?? 0.4) * 0.8)) { STATS.tgtIn++; tg.tgtIn++; } }
  const res = _follow(a, tx, tz, dt, o); sample(a, o); return res;
}
function _follow(a, tx, tz, dt, o) {
  const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz), vmax = (o.speed ?? 3) * dt;
  if (!walkerReady() || (d > (o.snap ?? 25))) { // pas encore de collision, ou trop loin (téléport du script) : on recale
    if (!walkerReady() || spotFree(tx, tz, o.r, o.h)) { a.x = tx; a.z = tz; a.y = groundAt(tx, tz, gAt(tx, tz) + 0.3, o.step ?? 0.45); a.blocked = 0; return true; }
  }
  if (d < 1e-4) { _step(a, 0, 0, o); return false; }
  const k = Math.min(1, vmax / d);
  return _step(a, dx * k, dz * k, o);
}
