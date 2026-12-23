// Boussole d'expédition. Fiable au Moyeu ; dans les mondes, des phénomènes la perturbent… parfois.
import { esc } from '../net/safe.js';
import { BIOMES } from '../world/biomes.js';
import { t } from '../i18n.js';

const CARD = [['E', 0], ['NE', 45], ['N', 90], ['NO', 135], ['O', 180], ['SO', 225], ['S', 270], ['SE', 315]];
// Phénomènes possibles par monde (index biome) : [type, poids]
const PHENOMENA = {
  4: [['tempete', 3], ['mirage', 2], ['magnetique', 1]],   // Western : tempête de sable, mirages
  5: [['blizzard', 3], ['aurore', 2], ['givre', 2]],       // Gelure : blizzard, aurore magnétique, givre sur le cadran
  0: [['magnetique', 2]], 1: [['parasite', 3]], 2: [['magnetique', 2], ['brume', 2]], 3: [['temporel', 3]], 6: [['brume', 2]], 7: [['brume', 3], ['magnetique', 1]],
};
export const PHENO_INFO = {
  tempete: { fog: 2.6, weather: 1, kind: 'dust' },
  mirage: {},
  magnetique: {},
  blizzard: { fog: 3, weather: 1, kind: 'snow' },
  aurore: {},
  givre: {},
  parasite: {}, brume: { fog: 2.2 }, temporel: {},
};
for (const k in PHENO_INFO) Object.assign(PHENO_INFO[k], { label: t('pheno.' + k + '.label'), msg: t('pheno.' + k + '.msg') });

const Hypot = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export class Compass {
  constructor(el) {
    this.el = el; this.strip = el.querySelector('.cp-strip'); this.status = el.querySelector('.cp-status');
    this.items = new Map();
    for (const [l, a] of CARD) this.item('c' + l, `<b>${t('cp.' + l)}</b>`, 'card');
    BIOMES.forEach((b, i) => this.item('w' + i, `<span style="color:${b.skyBot}">${b.name}</span>`, 'world'));
    this.item('hub', t('cp.hub'), 'hub'); this.item('obj', '◆', 'obj');
    for (let t = 0; t < 360; t += 15) if (t % 45) this.item('t' + t, '|', 'tick');
    this.event = null; this.nextRoll = 25; this.spin = 0; this.frozenYaw = 0;
    // historique (temporel) en anneau : 1800 × (cap, x, z), sans allocation par image
    this.hist = new Float32Array(1800 * 3); this.hN = 0; this.hI = 0;
    this.W = 0; this.wT = 0; this.k = {}; this._seen = new Set();
  }
  item(id, html, cls) { const d = document.createElement('div'); d.className = 'cp-i ' + cls; d.innerHTML = html; d._h = html; d._s = ''; this.strip.appendChild(d); this.items.set(id, d); return d; }
  // écritures DOM seulement quand la valeur change (sinon recalcul de style à chaque image)
  html(d, h) { if (d._h !== h) { d._h = h; d.innerHTML = h; } }
  css(k, v) { if (this.k[k] !== v) { this.k[k] = v; this.el.style.setProperty(k, v); } }

  // bearing en degrés, convention: 0 = Est, 90 = Nord (comme les biomes)
  static bearing(from, to) { let a = Math.atan2(-(to.z - from.z), to.x - from.x) * 180 / Math.PI; return (a + 360) % 360; }

  update(dt, { yaw, pos, hubFactor, biome, friends, objective, radar, enabled }, onEvent) {
    if (this._en !== enabled) { this._en = enabled; this.el.classList.toggle('hidden', !enabled); }
    // direction regardée → bearing
    // la caméra regarde vers (-sin yaw, -cos yaw) en (x, z)
    let view = (Math.atan2(Math.cos(yaw), -Math.sin(yaw)) * 180 / Math.PI + 360) % 360;
    // --- phénomènes aléatoires (jamais au Moyeu)
    const far = hubFactor < 0.2 && Math.hypot(pos.x, pos.z) > 220;
    if (this.event) { this.event.t -= dt; if (this.event.t <= 0 || !far) { onEvent?.(null, this.event.type); this.event = null; this.nextRoll = 30 + Math.random() * 40; } }
    else if (far) {
      this.nextRoll -= dt;
      if (this.nextRoll <= 0) {
        this.nextRoll = 25 + Math.random() * 35;
        const list = PHENOMENA[biome] || [];
        if (list.length && Math.random() < 0.4) {
          const tot = list.reduce((a, b) => a + b[1], 0); let r = Math.random() * tot; let type = list[0][0];
          for (const [t, w] of list) { if ((r -= w) <= 0) { type = t; break; } }
          this.event = { type, t: 18 + Math.random() * 25, dur: 0 };
          this.frozenYaw = view; this.fakeOff = Math.random() * 360;
          onEvent?.(type, null);
        }
      }
    }
    const ev = this.event?.type;
    if (ev) this.event.dur += dt;
    // historique pour le temporel
    { const H = this.hist, i = this.hI * 3; H[i] = view; H[i + 1] = pos.x; H[i + 2] = pos.z; this.hI = (this.hI + 1) % 1800; if (this.hN < 1800) this.hN++; }
    // --- perturbation de la lecture
    let shown = view, opacity = 1, jitter = 0, blur = 0, src = pos, mirage = false;
    if (ev === 'magnetique') { shown = view + Math.sin(this.event.dur * 2.3) * 70 + Math.sin(this.event.dur * 7.1) * 18; jitter = 3; }
    if (ev === 'aurore') { shown = view + 180 + Math.sin(this.event.dur * 0.8) * 25; jitter = 2; }
    if (ev === 'givre') shown = this.frozenYaw;
    if (ev === 'tempete' || ev === 'blizzard') { opacity = Math.max(0.06, 0.5 - this.event.dur * 0.08); blur = 3; }
    if (ev === 'brume') { opacity = 0.25; blur = 2; }
    if (ev === 'parasite') { jitter = 25; opacity = 0.5 + Math.random() * 0.5; }
    if (ev === 'mirage') { mirage = true; jitter = 2; }
    if (ev === 'temporel' && this.hN > 10) { const i = (this.hN < 1800 ? 0 : this.hI) * 3; shown = this.hist[i]; src = { x: this.hist[i + 1], z: this.hist[i + 2] }; }
    if (!enabled) return; // masquée : les phénomènes continuent, mais aucune écriture DOM
    this.css('--cp-op', opacity.toFixed(2)); this.css('--cp-blur', blur + 'px');
    if (this._ev !== (ev || '')) { this._ev = ev || ''; this.el.dataset.ev = this._ev; this.status.textContent = ev ? PHENO_INFO[ev].label : ''; }

    // largeur mesurée rarement (lire clientWidth après des écritures de style force une mise en page complète)
    if ((this.wT -= dt) <= 0 || !this.W) { this.wT = 1; this.W = this.strip.clientWidth || 520; }
    const W = this.W, SPAN = 200;
    const place = (id, bearing, extraJ = 0) => {
      const d = this.items.get(id); if (!d) return;
      let delta = ((bearing - shown + 540) % 360) - 180; delta = -delta; // droite = sens horaire
      delta += (Math.random() - 0.5) * (jitter + extraJ);
      const vis = Math.abs(delta) < SPAN / 2;
      if (d._v !== vis) { d._v = vis; d.style.display = vis ? '' : 'none'; }
      if (vis) { const tr = `translateX(${(W / 2 + delta / SPAN * W).toFixed(1)}px) translateX(-50%)`, op = ((1 - Math.abs(delta) / (SPAN / 2)) ** 0.5).toFixed(2);
        if (d._s !== tr) { d._s = tr; d.style.transform = tr; } if (d._o !== op) { d._o = op; d.style.opacity = op; } }
    };
    for (const [l, a] of CARD) place('c' + l, a);
    for (let t = 0; t < 360; t += 15) if (t % 45) place('t' + t, t);
    BIOMES.forEach((b, i) => place('w' + i, i * 45 + (mirage ? (Math.sin(this.event.dur * 3 + i) * 40) : 0)));
    place('hub', Compass.bearing(src, { x: 0, z: 0 }) + (mirage ? 90 : 0));
    const dHub = Math.hypot(src.x, src.z); this.html(this.items.get('hub'), `${t('cp.hub')} <small>${dHub > 80 ? Math.round(dHub) + ' m' : ''}</small>`);
    if (objective) { this.html(this.items.get('obj'), `◆ <small>${Math.round(Math.hypot(objective.x - src.x, objective.z - src.z))} m</small>`); place('obj', Compass.bearing(src, objective)); } else { const d = this.items.get('obj'); if (d._v !== false) { d._v = false; d.style.display = 'none'; } }
    // radar de l'Atelier : trouvaille et gisement les plus proches
    for (const id of ['rad0', 'rad1']) { const r = radar?.[+id[3]], d = this.items.get(id) || this.item(id, '', 'radar');
      if (r) { const h = `${r.icon} <small>${Math.round(Hypot(r.pos, src))} m</small>`; this.html(d, h); place(id, Compass.bearing(src, r.pos)); } else if (d._v !== false) { d._v = false; d.style.display = 'none'; } }
    // amis
    const seen = this._seen; seen.clear();
    for (const f of friends) {
      const id = 'f' + f.id; seen.add(id);
      if (!this.items.has(id)) this.item(id, '', 'friend');
      const d = this.items.get(id); this.html(d, `<i style="background:${f.color}"></i><small>${esc(f.name)} · ${Math.round(Math.hypot(f.pos.x - src.x, f.pos.z - src.z))} m</small>`);
      place(id, Compass.bearing(src, f.pos) + (mirage ? (Math.random() - 0.5) * 120 : 0), ev === 'magnetique' ? 60 : 0);
    }
    for (const [id, d] of this.items) if (id[0] === 'f' && !seen.has(id)) { d.remove(); this.items.delete(id); }
  }
}
