import { actionLabel, keyLabel } from '../game/settings.js';
import { t } from '../i18n.js';
import { esc } from '../net/safe.js';
const $ = id => document.getElementById(id);
// écrit une propriété (texte ou style) seulement si elle a changé : le HUD est mis à jour à chaque image,
// et chaque écriture DOM inutile relance un recalcul de style
function put(id, prop, v) { const e = $(id), c = e._c || (e._c = {}); if (c[prop] === v) return; c[prop] = v; if (prop === 'text') e.textContent = v; else e.style[prop] = v; }
const pct = v => (Math.round(v * 10) / 10) + '%';

export class UI {
  constructor(audio) {
    this.audio = audio; this.dialogQueue = []; this.dialogOpen = false;
    $('dialog').addEventListener('click', () => this.advance());
    this.keys = null; this.pAt = 0;
    document.querySelectorAll('.panel .close').forEach(b => b.addEventListener('click', () => this.closePanels()));
  }
  show(id, on = true) { $(id).classList.toggle('hidden', !on); }
  set(id, html) { $(id).innerHTML = html; }

  credits(v, bump) { const n = Math.floor(v); if (this._cr !== n) { this._cr = n; $('cr').textContent = n; } if (bump) { const c = $('credits'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } }
  world(name, color) { const w = $('world-name'); if (w.dataset.n !== name) { w.dataset.n = name; w.textContent = name; w.style.color = color; } }
  objective(html) { html = this.kt(html); const o = $('obj-text'); if (o.dataset.h !== html) { o.dataset.h = html; o.innerHTML = html; o.classList.remove('flash'); void o.offsetWidth; o.classList.add('flash'); } }
  // Remplace les jetons [E] [F] [H] [M] [Échap] par la touche réellement assignée
  kt(text) {
    if (!this.keys || !text) return text;
    const map = { A: 'left', D: 'right', E: 'interact', F: 'action', H: 'whistle', M: 'map', 'Échap': 'pause', Esc: 'pause' };
    return text.replace(/\[(A|D|E|F|H|M|Échap|Esc)\]/g, (m, t) => '[' + actionLabel(this.keys, map[t]) + ']');
  }
  // Appelé quand les touches changent : réécrit les libellés statiques
  setKeys(keys) {
    this.keys = keys; this._ckFor = null; const L = a => actionLabel(keys, a); // invalide le cache des libellés de cabine
    const mvk = i => ['forward', 'left', 'back', 'right'].map(a => keyLabel((keys[a] || [])[i] || (keys[a] || [])[0])).join('');
    const mv = [...new Set([mvk(0), mvk(1)])].join(' / ');
    $('d-next').textContent = t('ui.dnext', { k: L('interact') });
    for (const b of document.querySelectorAll('#shop .close')) b.textContent = t('ui.close', { k: L('pause') });
    for (const b of document.querySelectorAll('#map .close')) b.textContent = t('ui.close', { k: L('map') });
    $('title-hint').innerHTML = t('title.hint', { mv, interact: L('interact'), map: L('map'), whistle: L('whistle'), pause: L('pause'), help: L('help') });
    $('help-body').innerHTML = [
      [t('help.look'), t('help.lookKeys')],
      [t('help.move'), mv],
      [t('help.jump'), L('jump')], [t('help.run'), L('run')], [t('help.interact'), L('interact')],
      [t('help.action'), L('action')], [t('help.whistle'), L('whistle')], [t('help.map'), L('map')], [t('help.pause'), actionLabel(keys, 'pause', true)],
      [t('help.cab'), t('help.cabKeys', { fw: L('forward'), bk: L('back'), left: L('left'), right: L('right') })], [t('help.help'), t('help.helpKeys', { k: L('help') })],
    ].map(([a, b]) => `<div><span>${a}</span><kbd>${b}</kbd></div>`).join('');
    this.cabSteam = null; $('objective').querySelector('#obj-text').dataset.h = '';
    this.lastPrompt = null;
  }
  // Prompt d'interaction : stable (anti-clignotement : on garde le texte 300 ms après sa disparition)
  prompt(text) {
    const p = $('prompt'), now = performance.now();
    if (text) { this.pAt = now; this.pText = text; }
    else if (this.pText && now - this.pAt < 300) text = this.pText;
    else this.pText = null;
    if (!text) { if (!p.classList.contains('hidden')) p.classList.add('hidden'); return; }
    p.classList.remove('hidden');
    if (p.dataset.t !== text) { p.dataset.t = text; p.innerHTML = this.kt(text).replace(/\[([^\]]+)\]/g, '<kbd>$1</kbd>'); }
  }
  toast(text, big = false) {
    const now = performance.now(); this._recent ||= new Map();
    if (now - (this._recent.get(text) || 0) < 4000) return; this._recent.set(text, now);
    const box = document.getElementById('toasts'); while (box.children.length >= 4) box.firstChild.remove();
    const t = document.createElement('div'); t.className = 'toast' + (big ? ' big' : ''); t.innerHTML = this.kt(text); $('toasts').appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }
  // Bandeau d'aide à la souris (capture / glisser)
  lockHint(text) { const h = $('lockhint'); if (h.dataset.t !== (text || '')) { h.dataset.t = text || ''; h.textContent = text || ''; h.classList.toggle('hidden', !text); } }
  toggleHelp() { $('help').classList.toggle('hidden'); }
  progress(v, label) { if (v === null) { $('progress').classList.add('hidden'); return; } $('progress').classList.remove('hidden'); $('b-prog').style.width = (v * 100) + '%'; $('prog-label').textContent = label; }

  train(tr, cab) {
    this.show('train-panel', !!cab);
    if (!cab) return;
    const nw = tr.wagons.length; if (this._ln !== tr.def.name + nw) { this._ln = tr.def.name + nw; $('loco-name').textContent = tr.def.name + (nw ? t(nw > 1 ? 'hud.wagonsPl' : 'hud.wagons', { n: nw }) : ''); }
    const kmh = Math.abs(tr.speed) * 3.6;
    put('speed', 'text', Math.round(kmh) + (tr.speed < -0.1 ? ' ◂' : ''));
    put('speed-arc', 'strokeDashoffset', (126 - 126 * Math.min(1, Math.abs(tr.speed) / tr.vmax)).toFixed(1));
    const steam = tr.kind === 'vapeur', dr = tr.kind === 'draisine';
    if (this._kind !== tr.kind) { this._kind = tr.kind; const row = id => $(id).parentElement.parentElement;
      for (const id of ['b-coal', 'b-water']) row(id).style.display = steam ? '' : 'none';
      row('b-press').style.display = dr ? 'none' : ''; $('pump-row').style.display = dr ? '' : 'none'; }
    if (dr) put('b-pump', 'width', pct((tr.pumpPower || 0) * 100));
    else { const pl = $('b-press').parentElement.parentElement.firstElementChild, ptx = t(steam ? 'hud.pressure' : tr.def.tank ? 'hud.fuel' : 'hud.rays'); if (pl.textContent !== ptx) pl.textContent = ptx;
      put('b-press', 'width', pct(steam ? tr.pressure : tr.def.tank ? tr.fuel / tr.maxFuel * 100 : 100)); }
    if (steam) { put('b-coal', 'width', pct(tr.coal / tr.maxCoal * 100)); put('b-water', 'width', pct(tr.water / tr.maxWater * 100)); }
    const ex = tr.upcomingExits();
    put('switch', 'opacity', ex.length > 1 ? '1' : '0.45');
    const swT = tr.switchText ? tr.switchText() : (tr.pref === 0 ? t('hud.straight') : t('hud.branch'));
    put('sw', 'text', swT);
    put('sw', 'color', swT === t('hud.straight') ? 'var(--good)' : 'var(--warn)');
    put('next-node', 'text', ex.length > 1 ? t('hud.switchIn', { d: Math.round(tr.distToNode()) }) : (ex.length === 0 ? t('hud.bufferIn', { d: Math.round(tr.distToNode()) }) : ''));
    if (this._ckFor === this.keys && this._ckKind === tr.kind) { put('sw-keys', 'text', this._swk); return; } // libellés des touches : recalculés seulement si les touches changent
    this._ckFor = this.keys; this._ckKind = tr.kind;
    const k = this.keys, L = (a, all) => actionLabel(k, a, all), K = t => `<kbd>${t}</kbd>`;
    const ck = !steam && tr.kind !== 'draisine'
      ? t('hud.cabDiesel', { fw: K(L('forward', true)), bk: K(L('back')), jump: K(L('jump')), left: K(L('left')), right: K(L('right')), whistle: K(L('whistle')), interact: K(L('interact')) })
      : steam
      ? t('hud.cabSteam', { fw: K(L('forward', true)), bk: K(L('back')), jump: K(L('jump')), action: K(L('action')), whistle: K(L('whistle')), interact: K(L('interact')) })
      : t('hud.cabDraisine', { fw: K(L('forward', true)), bk: K(L('back')), action: K(L('action')), jump: K(L('jump')), left: K(L('left')), right: K(L('right')), whistle: K(L('whistle')), interact: K(L('interact')) });
    if ($('cab-keys').dataset.h !== ck) { $('cab-keys').dataset.h = ck; $('cab-keys').innerHTML = ck; }
    this._swk = `(${L('left')} / ${L('right')})`; put('sw-keys', 'text', this._swk);
  }
  oxy(v, visible, msg) { this.show('oxy', visible); if (!visible) return; put('b-oxy', 'width', pct(v)); $('oxy').classList.toggle('low', v < 30); put('oxy-msg', 'text', msg || ''); }
  temp(v, visible) { this.show('temp', visible); if (!visible) return; put('b-temp', 'width', pct(v)); $('temp').classList.toggle('cold', v < 30); }
  bag(items, max) { $('bag').innerHTML = Array.from({ length: max }, (_, i) => `<div class="slot">${items[i] ? items[i].icon : ''}</div>`).join(''); }
  players(list) { $('players').innerHTML = list.map(p => `<span><i style="background:${p.color}"></i>${esc(p.name)}</span>`).join(''); }

  // Dialogues en bulles avec effet machine à écrire
  say(lines, onDone) { this.dialogQueue.push(...lines.map(l => ({ ...l }))); if (onDone) this.dialogQueue.push({ cb: onDone }); if (!this.dialogOpen) this.advance(true); }
  advance(force) {
    const now = performance.now(); if (!force && now - (this._lastAdv || 0) < 220) return; this._lastAdv = now;
    if (this.typing) { this.typing = false; return; }
    const n = this.dialogQueue.shift();
    if (!n) { this.dialogOpen = false; this.show('dialog', false); return; }
    if (n.cb) { n.cb(); return this.advance(true); }
    this.dialogOpen = true; this.show('dialog', true);
    $('d-who').textContent = n.who; $('d-who').style.color = n.color || 'var(--brass)';
    $('d-portrait').textContent = n.icon || '◈'; $('d-portrait').style.borderColor = n.color || 'var(--brass)';
    const el = $('d-text'); el.textContent = ''; let i = 0; this.typing = true;
    if (n.beep) this.audio.beeps(Math.min(10, n.text.length / 8), n.beep);
    const tick = () => { if (!this.typing) { el.textContent = n.text; return; } el.textContent = n.text.slice(0, ++i); if (i < n.text.length) setTimeout(tick, 18); else this.typing = false; };
    tick();
  }

  openPanel(id) { this.closePanels(); this.show(id, true); this.panel = id; document.exitPointerLock?.(); }
  closePanels() { for (const id of ['shop', 'map', 'pause']) this.show(id, false); this.panel = null; }

  letterbox(on) { $('letterbox').classList.toggle('on', on); }
  fade(on, white = false) { const f = $('fade'); f.classList.toggle('white', white); f.style.opacity = on ? 1 : 0; }
}
