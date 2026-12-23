// OCTORAIL — les six richesses des mondes rallumés (l'Or-moteur et la glace-mémoire vivent dans entities.js).
// Chacune se comporte selon son monde : la puce se téléporte, la plume flotte, la seconde n'existe qu'une seconde sur deux…
// Une InstancedMesh par monde ; état partagé : S.res = { clé: [indices ramassés] }.
import * as THREE from 'three';
import { RICHES } from '../data/riches.js';
import { part, merge } from './entities.js';
import { mulberry } from '../util/noise.js';
import { sectorIndex } from '../world/biomes.js';
import { VOX } from '../world/voxcol.js';
import { t } from '../i18n.js';

const PI = Math.PI, H = PI / 2, PER_WORLD = 20;
const GEO = {
  ambre() { // écailles d'ambre qui se chevauchent, fichées dans la carapace
    const p = [];
    for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.12 + i * 0.075, h = 1.25 - i * 0.08; p.push(part(new THREE.ConeGeometry(0.34, h, 5), i % 3 ? '#ffab2e' : '#ffd98a', [Math.cos(a) * d, h * 0.42, Math.sin(a) * d], [Math.sin(a) * 0.45, a, -Math.cos(a) * 0.45], [1, 1, 0.45])); }
    p.push(part(new THREE.IcosahedronGeometry(0.75, 0), '#5a4a26', [0, -0.12, 0], [0.2, 0.5, 0], [1.3, 0.45, 1.3])); return merge(p);
  },
  puce() { // puce-souvenir : boîtier noir, cœur rose, pattes dorées
    const p = [part(new THREE.BoxGeometry(1, 0.16, 1), '#1c1430'), part(new THREE.BoxGeometry(0.5, 0.2, 0.5), '#ff4fd8', [0, 0.03, 0]), part(new THREE.BoxGeometry(0.22, 0.24, 0.22), '#ffffff', [0, 0.04, 0])];
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const o = -0.4 + i * 0.16; p.push(part(new THREE.BoxGeometry(0.16, 0.05, 0.06), '#ffd27a', [s * 0.56, 0, o]), part(new THREE.BoxGeometry(0.06, 0.05, 0.16), '#ffd27a', [o, 0, s * 0.56])); }
    const g = merge(p); g.rotateX(H * 0.75); return g;
  },
  plume() { // plume-ferraille : rachis d'acier et barbes de tôle
    const p = [part(new THREE.CylinderGeometry(0.02, 0.045, 1.9, 6), '#8fa3b5')];
    for (let i = 0; i < 11; i++) for (const s of [-1, 1]) { const y = -0.55 + i * 0.13, l = 0.42 * Math.sin((i + 2) / 13 * PI); p.push(part(new THREE.BoxGeometry(l, 0.09, 0.02), i % 2 ? '#d9f0ff' : '#9fcbe8', [s * l * 0.48, y + 0.1, 0], [0, s * 0.35, s * 0.55])); }
    const g = merge(p); g.rotateZ(-0.5); return g;
  },
  seconde() { // seconde cristallisée : sablier dont le sable est un éclat de lumière
    return merge([part(new THREE.ConeGeometry(0.34, 0.55, 8), '#fff1c4', [0, 0.27, 0], [PI, 0, 0]), part(new THREE.ConeGeometry(0.34, 0.55, 8), '#ffd27a', [0, -0.27, 0]),
      part(new THREE.CylinderGeometry(0.42, 0.42, 0.09, 12), '#b07a26', [0, 0.58, 0]), part(new THREE.CylinderGeometry(0.42, 0.42, 0.09, 12), '#b07a26', [0, -0.58, 0]),
      ...[0, 1, 2].map(i => part(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 5), '#8a5a1a', [Math.cos(i * 2.09) * 0.38, 0, Math.sin(i * 2.09) * 0.38]))]);
  },
  cire() { // cire-étoile : bougies fondues autour d'une étoile
    const p = [part(new THREE.SphereGeometry(0.75, 10, 6, 0, PI * 2, 0, H), '#ffb870', [0, -0.05, 0], [0, 0, 0], [1, 0.4, 1])];
    for (const [x, z, h] of [[0.32, 0.1, 0.8], [-0.3, 0.2, 0.6], [0.02, -0.36, 1.0]]) p.push(part(new THREE.CylinderGeometry(0.12, 0.17, h, 8), '#ffe3bd', [x, h / 2, z]), part(new THREE.ConeGeometry(0.07, 0.24, 6), '#fff2a0', [x, h + 0.14, z]));
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; p.push(part(new THREE.ConeGeometry(0.12, 0.42, 4), '#ff7a2a', [Math.cos(a) * 0.55, 0.22, Math.sin(a) * 0.55], [0, -a, -H], [1, 1, 0.6])); }
    return merge(p);
  },
  mycelium() { // mycélium-cuivre : chapeaux violets, pieds et filaments de cuivre
    const p = [];
    for (const [x, z, h, r] of [[0, 0, 1.1, 0.5], [0.5, 0.2, 0.7, 0.32], [-0.42, 0.32, 0.55, 0.28], [0.05, -0.5, 0.42, 0.24]]) p.push(part(new THREE.CylinderGeometry(r * 0.16, r * 0.3, h, 7), '#c9763f', [x, h / 2, z]), part(new THREE.SphereGeometry(r, 12, 6, 0, PI * 2, 0, H), '#c77bff', [x, h - 0.04, z], [0, 0, 0], [1, 0.75, 1]), part(new THREE.TorusGeometry(r * 0.8, 0.03, 4, 14), '#f0b0ff', [x, h, z], [H, 0, 0]));
    for (let i = 0; i < 7; i++) { const a = i * 0.9; p.push(part(new THREE.BoxGeometry(0.7, 0.03, 0.04), '#e08a4a', [Math.cos(a) * 0.5, 0.03, Math.sin(a) * 0.5], [0, -a, 0])); }
    return merge(p);
  },
};

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const hash = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

export function createRiches({ scene, terrain, net, sparks, audio, ui, S, push, hasRoom, stash, fullMsg }) {
  const sets = {};
  // Placement : seulement quand la collision géométrique est complète (calculée en tâche de fond), pour ne rien poser dans un mur ;
  // tirage déterministe sur des données complètes = mêmes gisements, mêmes indices chez tous les joueurs.
  function place({ R, list, mesh, glowM }) {
    const rnd = mulberry(9000 + R.w * 31), edges = net.edges.filter(e => e.biome === R.w && e.pts.length > 12);
    for (let tries = 0; list.length < PER_WORLD && tries < 4000 && edges.length; tries++) {
      const e = edges[Math.floor(rnd() * edges.length)], k = 2 + Math.floor(rnd() * (e.pts.length - 4)), p = e.pts[k], a = e.pts[k - 2], b = e.pts[k + 2];
      const nx = -(b.z - a.z), nz = b.x - a.x, L = Math.hypot(nx, nz) || 1, off = (rnd() < 0.5 ? -1 : 1) * (7 + rnd() * 13);
      const x = p.x + nx / L * off, z = p.z + nz / L * off, y = terrain.heightAt(x, z);
      if (sectorIndex(x, z) !== R.w || Math.hypot(x, z) < 160 || net.nearest(x, z, 5.5)) continue;
      if (Math.abs(y - p.y) > 14 || VOX.solid(x, z, y + 0.4, y + 1.8, 1.0)) continue;          // ni dans un mur, ni au fond d'un ravin
      if (list.some(o => (o.x - x) ** 2 + (o.z - z) ** 2 < 14 * 14)) continue;
      list.push({ x, y, z, ph: rnd() * 10, yaw: rnd() * 6, sc: 0.9 + rnd() * 0.45, hp: 1, alive: true, pos: new THREE.Vector3(x, y, z), show: 1 });
    }
    mesh.count = glowM.count = list.length;
    if (list.length < PER_WORLD / 2) console.warn('Richesses : peu de place pour', R.key, list.length);
  }
  for (const R of RICHES) {
    if (!GEO[R.key]) continue;
    const list = [], mesh = new THREE.InstancedMesh(GEO[R.key](), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.25, flatShading: true, emissive: R.color, emissiveIntensity: 0.16 }), PER_WORLD);
    // colonne de lueur discrète : on repère un gisement depuis la cabine
    const glowM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.26, 7, 8, 1, true).translate(0, 3.5, 0), new THREE.MeshBasicMaterial({ color: R.color, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), PER_WORLD);
    for (const m of [mesh, glowM]) { m.count = 0; m.frustumCulled = false; Object.assign(m.userData, { noCollide: true, noCull: true, noChunk: true }); scene.add(m); }
    mesh.name = 'riche-' + R.key; sets[R.key] = { R, list, mesh, glowM };
  }

  // position / taille selon la « règle » du monde
  function pose(R, o, i, time) {
    let y = 0, yaw = o.yaw, sc = o.sc * (0.45 + 0.55 * o.hp), show = 1, x = o.x, z = o.z;
    if (R.key === 'puce') { const k = Math.floor(time / 4.5 + o.ph), f = (time / 4.5 + o.ph) % 1, a = hash(k + i * 7) * PI * 2, d = 1 + hash(k * 3 + i) * 2.5; x += Math.cos(a) * d; z += Math.sin(a) * d; y = 1.1 + Math.sin(time * 3 + o.ph) * 0.12; yaw = time * 1.2; show = Math.min(1, f * 12, (1 - f) * 12); }
    else if (R.key === 'plume') { y = 1.3 + (1 + Math.sin(time * 0.8 + o.ph)) * 1.5; yaw = time * 0.5 + o.ph; }
    else if (R.key === 'seconde') { y = 1.15; yaw = time * 2; show = Math.max(0, Math.min(1, 0.5 + Math.sin(time * 1.5 + o.ph) * 2.2)); }
    else if (R.key === 'mycelium') sc *= 1 + Math.sin(time * 1.7 + o.ph) * 0.06;
    o.show = show; o.pos.set(x, o.y + y, z); return [yaw, Math.max(0.001, sc * show)];
  }
  function write(st, i, time) {
    const o = st.list[i]; let yaw = 0, sc = 0.0001;
    if (o.alive) [yaw, sc] = pose(st.R, o, i, time);
    _q.setFromEuler(_e.set(0, yaw, 0)); st.mesh.setMatrixAt(i, _m.compose(o.pos, _q, _s.setScalar(sc)));
    st.glowM.setMatrixAt(i, _m.compose(_p.set(o.pos.x, o.y, o.pos.z), _q, _s.setScalar(o.alive ? Math.max(0.001, o.show) : 0.0001)));
  }
  function burst(o, color, n = 22) { for (let k = 0; k < n; k++) sparks.emit(_p.copy(o.pos).setY(o.pos.y + 0.6).clone(), new THREE.Vector3((Math.random() - 0.5) * 7, 1 + Math.random() * 6, (Math.random() - 0.5) * 7), { life: 0.8, size: 0.45, color }); }
  let ruee = -1; // monde en « ruée » (valeur doublée), voir events.js
  function take(key, i) {
    const st = sets[key], o = st.list[i], R = st.R;
    if (!hasRoom()) return false;
    const dbl = ruee === R.w;
    if (stash({ icon: R.icon, value: R.value * (dbl ? 2 : 1), res: key }) === false) return false;
    o.alive = false; o.hp = 1; (((S().res ??= {})[key]) ??= []).push(i); burst(o, R.color); audio.pickup();
    const s = S(); s.seenRes ??= []; // première fois : un mot de lore sur la matière
    if (!s.seenRes.includes(key)) { s.seenRes.push(key); ui.toast(`${R.icon} <b>${R.name}</b> — ${t('res.' + key + '.lore')}`, true); }
    push(); return true;
  }
  let near = null, warn = -9, clock = 0, done = false;
  const api = {
    sets,
    // à pied : renvoie l'invite (ou null)
    foot(player, holdF, pressE, dt) {
      let best = null, bd = 3.1;
      for (const st of Object.values(sets)) for (let i = 0; i < st.list.length; i++) { const o = st.list[i]; if (!o.alive || o.show < 0.4) continue; if (Math.abs(o.x - player.pos.x) > 8 || Math.abs(o.z - player.pos.z) > 8) continue;
        const d = Math.hypot(o.pos.x - player.pos.x, (o.pos.y - player.pos.y - (st.R.mode === 'grab' ? 1 : 0)) * 0.8, o.pos.z - player.pos.z); if (d < bd) { bd = d; best = { st, o, i }; } }
      if (near && (!best || best.o !== near)) { near.hp = 1; near = null; ui.progress(null); }
      if (!best) return null;
      const { st, o, i } = best, R = st.R, label = t(R.mode === 'mine' ? 'res.mine' : 'res.grab', { icon: R.icon, name: R.name });
      const wants = R.mode === 'mine' ? holdF : pressE;
      if (wants && !hasRoom()) { if (clock - warn > 2) { warn = clock; ui.toast(fullMsg()); audio.deny(); } return label; }
      if (R.mode === 'grab') { if (pressE) take(R.key, i); return label; }
      if (holdF) { near = o; o.hp = Math.max(0, o.hp - dt / 1.4); ui.progress(1 - o.hp, R.name);
        if (Math.random() < 0.5) burst(o, R.color, 1);
        if (o.hp <= 0) { ui.progress(null); near = null; take(R.key, i); }
      } else if (near === o) { near = null; o.hp = 1; ui.progress(null); }
      return label;
    },
    // aimant de voie : tout ce qui est à portée de la locomotive saute dans la soute
    magnet(pos, R) { if (!hasRoom()) return; for (const [key, st] of Object.entries(sets)) for (let i = 0; i < st.list.length; i++) { const o = st.list[i]; if (o.alive && (o.x - pos.x) ** 2 + (o.z - pos.z) ** 2 < R * R) { take(key, i); return; } } },
    update(dt, time, cam) {
      clock = time;
      for (const st of Object.values(sets)) { let dirty = !done;
        for (let i = 0; i < st.list.length; i++) { const o = st.list[i]; if (done && !o.dirty && (o.x - cam.x) ** 2 + (o.z - cam.z) ** 2 > 260 * 260) continue; o.dirty = false; write(st, i, time); dirty = true; }
        if (dirty) { st.mesh.instanceMatrix.needsUpdate = true; st.glowM.instanceMatrix.needsUpdate = true; } }
      done = true;
    },
    // recale l'affichage sur l'état partagé (chargement, autre joueur, repousse)
    sync() { const r = S().res || {}; for (const [key, st] of Object.entries(sets)) { const tk = new Set(r[key] || []); st.list.forEach((o, i) => { const a = !tk.has(i); if (a !== o.alive) { o.alive = a; o.hp = 1; o.dirty = true; } }); } },
    // un tiers de ce qui a été ramassé repousse ; all : tout le monde w repousse (ruée)
    regrow(w = null) { const r = S().res; if (!r) return 0; let n = 0; for (const [key, arr] of Object.entries(r)) { if (w !== null && sets[key]?.R.w !== w) continue; n += arr.splice(0, w !== null ? arr.length : Math.ceil(arr.length / 3)).length; } if (n) api.sync(); return n; },
    setRush(w) { ruee = w; },
    nearest(pos) { let b = null, bd = 1e9; for (const st of Object.values(sets)) for (const o of st.list) if (o.alive) { const d = (o.x - pos.x) ** 2 + (o.z - pos.z) ** 2; if (d < bd) { bd = d; b = { pos: o.pos, icon: st.R.icon }; } } return b; },
    take,
  };
  VOX.whenReady().then(() => { for (const st of Object.values(sets)) place(st); done = false; api.ready = true; api.sync(); });
  return api;
}
