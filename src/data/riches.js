// Les huit richesses d'Halcyre, l'Atelier (locos + améliorations) et les commandes des mondes. Données pures, sans three.js.
import { t } from '../i18n.js';

// w = index du monde (biomes.js) ; mode : 'mine' = [F] maintenu, 'grab' = [E] ; or et glace ont leur propre module (entities.js)
export const RICHES = [
  { key: 'ambre',    w: 0, icon: '🔶', value: 45, mode: 'mine', color: '#ffab2e' },
  { key: 'puce',     w: 1, icon: '💾', value: 45, mode: 'grab', color: '#ff4fd8' },
  { key: 'plume',    w: 2, icon: '🪶', value: 50, mode: 'grab', color: '#bfe6ff' },
  { key: 'seconde',  w: 3, icon: '⏳', value: 50, mode: 'grab', color: '#ffd27a' },
  { key: 'or',       w: 4, icon: '🪙', value: 30, color: '#ffcc33' },
  { key: 'glace',    w: 5, icon: '💠', value: 30, color: '#8fe0ff' },
  { key: 'cire',     w: 6, icon: '🕯️', value: 45, mode: 'mine', color: '#ff9a4a' },
  { key: 'mycelium', w: 7, icon: '🍄', value: 50, mode: 'mine', color: '#c77bff' },
];
export const RICHE = Object.fromEntries(RICHES.map(r => [r.key, r]));
for (const r of RICHES) r.name = t('res.' + r.key);

// Locomotives de l'Atelier : crédits + ressources de la Réserve
export const FORGE = [
  { id: 'diesel', icon: '🚄', price: 350, needs: 'vapeur', res: { or: 4, puce: 3, ambre: 4 } },
  { id: 'batisseur', icon: '🌟', price: 800, needs: 'diesel', guardians: 8, res: Object.fromEntries(RICHES.map(r => [r.key, 4])) },
];
// Améliorations à niveaux : le coût grimpe à chaque niveau
export const UPGRADES = [
  { id: 'moteur',  icon: '⚡', max: 3, price: 120, needs: 'vapeur', res: { ambre: 2, seconde: 1 } },
  { id: 'freins',  icon: '🛑', max: 2, price: 80,  needs: 'vapeur', res: { glace: 2, cire: 1 } },
  { id: 'soute',   icon: '🧱', max: 2, price: 90,  needs: 'vapeur', res: { cire: 2, or: 2 } },
  { id: 'poumon',  icon: '🫁', max: 3, price: 70,  res: { mycelium: 2 } },
  { id: 'aimant',  icon: '🧲', max: 2, price: 150, needs: 'vapeur', res: { plume: 2, puce: 2 } },
  { id: 'radar',   icon: '📡', max: 1, price: 100, res: { puce: 1, glace: 2 } },
];
for (const x of [...FORGE, ...UPGRADES]) { x.name = t('forge.' + x.id + '.name'); x.desc = t('forge.' + x.id + '.desc'); }

export const upLevel = (S, id) => (S.up?.[id] | 0);
export function upCost(u, lvl) { // coût pour passer de lvl à lvl + 1
  return { price: Math.round(u.price * (1 + lvl * 0.8)), res: Object.fromEntries(Object.entries(u.res).map(([k, n]) => [k, n * (lvl + 1)])) };
}
export function canPay(S, cost) { return S.credits >= cost.price && Object.entries(cost.res).every(([k, n]) => (S.depot?.[k] | 0) >= n); }
export function pay(S, cost) { S.credits -= cost.price; takeRes(S, cost.res); }
export function takeRes(S, res) { S.depot = { ...S.depot }; for (const [k, n] of Object.entries(res)) S.depot[k] = Math.max(0, (S.depot[k] | 0) - n); }
export function addRes(S, key, n = 1) { S.depot = { ...S.depot, [key]: (S.depot?.[key] | 0) + n }; }

// Effets chiffrés des améliorations
export function modsOf(S) {
  return { speed: 1 + 0.08 * upLevel(S, 'moteur'), brake: 1 + 0.4 * upLevel(S, 'freins'), cap: 1 + 0.5 * upLevel(S, 'soute'),
    storage: 12 + 12 * upLevel(S, 'soute'), oxy: 1 + 0.4 * upLevel(S, 'poumon'), magnet: [0, 16, 26][upLevel(S, 'aimant')] || 0, radar: upLevel(S, 'radar') > 0 };
}

// ------------------------------------------------------------------ Commandes : trois à la fois, honorées depuis la Réserve
export const ORDER_SLOTS = 3, ORDER_BONUS_EVERY = 5, ORDER_BONUS = 200;
export function newOrder(done, taken = [], rnd = Math.random) {
  // les premières commandes restent dans les deux mondes les plus simples, puis tout s'ouvre
  const pool = RICHES.filter(r => done >= 2 || r.key === 'or' || r.key === 'glace');
  const free = pool.filter(r => !taken.includes(r.key)), src = free.length ? free : pool;
  const a = src[Math.floor(rnd() * src.length)], need = { [a.key]: 2 + Math.floor(rnd() * 2) + Math.min(2, Math.floor(done / 6)) };
  if (done >= 4 && rnd() < 0.45) { const rest = RICHES.filter(r => r !== a), b = rest[Math.floor(rnd() * rest.length)]; need[b.key] = 1 + Math.floor(rnd() * 2); }
  const others = [0, 1, 2, 3, 4, 5, 6, 7].filter(w => !(RICHES.find(r => r.w === w).key in need)); // on ne commande pas ce qu'on a chez soi
  const worth = Object.entries(need).reduce((s, [k, n]) => s + RICHE[k].value * n, 0);
  return { w: others[Math.floor(rnd() * others.length)], main: a.key, need, pay: Math.round((40 + worth * 0.9) / 5) * 5 };
}
export function fillOrders(S, rnd = Math.random) {
  const list = (S.orders || []).slice(); let ch = false;
  while (list.length < ORDER_SLOTS) { list.push(newOrder(S.ordersDone | 0, list.map(o => o.main), rnd)); ch = true; }
  if (ch) S.orders = list; return ch;
}
export const canDeliver = (S, o) => Object.entries(o.need).every(([k, n]) => (S.depot?.[k] | 0) >= n);
// honore la commande i ; renvoie { pay, bonus } ou null
export function deliverOrder(S, i, rnd = Math.random) {
  const o = S.orders?.[i]; if (!o || !canDeliver(S, o)) return null;
  takeRes(S, o.need); S.ordersDone = (S.ordersDone | 0) + 1;
  S.orders = S.orders.filter((_, k) => k !== i); fillOrders(S, rnd);
  return { pay: o.pay, bonus: S.ordersDone % ORDER_BONUS_EVERY === 0 ? ORDER_BONUS : 0 };
}
