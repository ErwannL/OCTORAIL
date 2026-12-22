// Onglets « Atelier » et « Commandes » du Comptoir : renvoie des fabriques de lignes, paginées par openShop() (main.js).
import { RICHES, RICHE, FORGE, UPGRADES, upLevel, upCost, canPay, pay, canDeliver, deliverOrder, fillOrders, ORDER_BONUS, ORDER_BONUS_EVERY } from '../data/riches.js';
import { BIOMES } from '../world/biomes.js';
import { SHOP } from '../game/state.js';
import { t } from '../i18n.js';

const el = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
const btn = (label, off, fn) => { const b = document.createElement('button'); b.innerHTML = label; b.disabled = off; b.onclick = fn; return b; };
const resList = (S, res) => Object.entries(res).map(([k, n]) => { const have = S.depot?.[k] | 0; return `<i class="${have >= n ? 'ok' : ''}" title="${RICHE[k].name}">${RICHE[k].icon} ${Math.min(have, n)}/${n}</i>`; }).join('');
const cost = (S, c) => `<div class="cost"><i class="${S.credits >= c.price ? 'ok' : ''}">${c.price} ◈</i>${resList(S, c.res)}</div>`;

export function reserveBar(S) { return el('reserve', RICHES.map(r => { const n = S.depot?.[r.key] | 0; return `<span class="${n ? '' : 'none'}" title="${r.name} — ${BIOMES[r.w].name}">${r.icon}<b>${n}</b></span>`; }).join('')); }
export const ordersIntro = S => t('shop.howOrders', { n: S.ordersDone | 0, b: ORDER_BONUS, r: ORDER_BONUS_EVERY - (S.ordersDone | 0) % ORDER_BONUS_EVERY });

// c = { S, audio, ui, loco, setLoco(id), changed(), refresh(), homes, addCredits, train }
export function workshopRows(c) {
  const { S, audio, ui } = c, rows = [], poor = () => { audio.deny(); ui.toast(t('forge.poor')); };
  const locoRow = (it, owned) => () => {
    const row = el('item', `<div class="demo" data-demo="${it.id}"><small class="demo-cap"></small></div><div><b>${it.icon} ${it.name}</b><small>${it.desc}</small>${owned ? '' : cost(S, it)}</div>`);
    if (owned) row.appendChild(btn(t(c.loco === it.id ? 'forge.inUse' : 'forge.use'), c.loco === it.id, () => { if (Math.abs(c.train.speed) > 0.6) { audio.deny(); ui.toast(t('forge.parked')); return; } c.setLoco(it.id); audio.clunk(); ui.toast(t('forge.active', { icon: it.icon, name: it.name }), true); c.refresh(); }));
    else {
      const locked = it.needs && !S.owned[it.needs], guard = it.guardians && c.homes < it.guardians;
      row.appendChild(btn(guard ? t('forge.guard', { n: it.guardians, h: c.homes }) : locked ? t('shop.locked') : `${it.price} ◈`, !!(locked || guard), () => {
        if (!canPay(S, it)) return poor(); if (Math.abs(c.train.speed) > 0.6) { audio.deny(); ui.toast(t('forge.parked')); return; }
        pay(S, it); S.owned[it.id] = true; c.setLoco(it.id); audio.fanfare(); ui.toast(t('forge.done', { icon: it.icon, name: it.name }), true); c.changed(); c.refresh(); }));
    }
    return row;
  };
  const steam = SHOP.find(x => x.id === 'vapeur');
  for (const it of FORGE) rows.push(locoRow(it, !!S.owned[it.id]));
  if (S.owned.diesel) rows.push(locoRow(steam, true)); // on garde la Vieille-Bouilloire sous la main
  for (const u of UPGRADES) rows.push(() => {
    const l = upLevel(S, u.id), max = l >= u.max, k = upCost(u, l), locked = u.needs && !S.owned[u.needs];
    const row = el('item' + (max ? ' owned' : ''), `<div class="demo icon-demo"><span>${u.icon}</span></div><div><b>${u.icon} ${u.name}<span class="pips">${'●'.repeat(l)}${'○'.repeat(u.max - l)}</span></b><small>${u.desc}</small>${max ? '' : cost(S, k)}</div>`);
    row.appendChild(btn(max ? t('forge.max') : locked ? t('shop.locked') : `${k.price} ◈`, !!(max || locked), () => {
      if (!canPay(S, k)) return poor();
      pay(S, k); S.up = { ...S.up, [u.id]: l + 1 }; audio.fanfare(); ui.toast(t('forge.up', { icon: u.icon, name: u.name, n: l + 1 }), true); c.changed(); c.refresh(); }));
    return row;
  });
  return rows;
}
export function orderRows(c) {
  const { S } = c; if (fillOrders(S)) c.changed();
  return S.orders.map((o, i) => () => {
    const ok = canDeliver(S, o), b = BIOMES[o.w];
    const row = el('item order', `<div class="order-ic">${RICHE[o.main].icon}</div><div><b>${t('ord.title', { w: b.name })}</b><small>${t('ord.' + o.w)}</small><div class="cost">${resList(S, o.need)}</div></div>`);
    row.appendChild(btn(t(ok ? 'ord.deliver' : 'ord.missing', { p: o.pay }), !ok, () => { const r = deliverOrder(S, i); if (!r) return; c.addCredits(r.pay, t('ord.paid')); c.audio.fanfare(); if (r.bonus) c.addCredits(r.bonus, t('ord.bonus')); c.refresh(); }));
    return row;
  });
}
