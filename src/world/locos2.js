import * as THREE from 'three';
import { Kit, MAT, G, mat, glow } from './kit.js';
import { wheel, seatWheel, brassPlate, haloTex } from './vehicles.js';
import { BIOMES } from './biomes.js';

// Locomotives de l'Atelier (v45) : le diesel « Grand-Vent » et la locomotive des Bâtisseurs, à huit cheminées.
// Mêmes conventions que vehicles.js : +z = avant, y = 0 sur le rail, userData lu par train.js / main.js.
const PI = Math.PI, H = PI / 2;
const adder = (k) => (geo, m, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => k.add(geo, m, { p, r, s });

function headlight(g, y, z, color = '#ffe7b0', r = 0.2) {
  const lens = new THREE.Mesh(new THREE.CircleGeometry(r, 18), glow(color, 5)); lens.position.set(0, y, z); g.add(lens);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(4, 34, 20, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.035, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide }));
  beam.rotation.x = -H; beam.position.set(0, y - 0.5, z + 17); beam.userData.noCollide = true; g.add(beam); g.userData.beam = beam;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.set(0, y, z + 0.08); halo.userData.noCollide = true; g.add(halo); g.userData.halo = halo;
}
function chassis(add, len, frame, trim) {
  const steel = MAT.steel();
  add(G.rbox(2.2, 0.4, len, 0.05), frame, [0, 1.0, 0]);
  for (const s of [-1, 1]) add(G.box(0.06, 0.08, len), trim, [s * 1.12, 1.14, 0]);
  for (const e of [-1, 1]) {
    add(G.rbox(2.6, 0.5, 0.24, 0.05), trim, [0, 1.0, e * (len / 2 + 0.05)]);
    for (const x of [-0.85, 0.85]) { add(G.cyl(0.12, 0.12, 0.35, 12), steel, [x, 1.0, e * (len / 2 + 0.3)], [H, 0, 0]); add(G.cyl(0.23, 0.23, 0.06, 18), steel, [x, 1.0, e * (len / 2 + 0.48)], [H, 0, 0]); }
    add(G.box(0.14, 0.14, 0.5), steel, [0, 0.9, e * (len / 2 + 0.3)]);
  }
}
function axles(g, zs, r, opts) { const out = []; for (const z of zs) for (const s of [-1, 1]) out.push(seatWheel(g, wheel(r, opts), s, r, z)); return out; }
function finish(g, len, cabZ, cabY = 1.28) {
  Object.assign(g.userData, { length: len + 1, hookFront: len / 2 + 0.5, hookRear: -len / 2 - 0.5, hookY: 0.66, cab: new THREE.Vector3(0, cabY, cabZ), cabBack: new THREE.Vector3(0, cabY, cabZ) });
  g.traverse(o => { if (o.isMesh) o.castShadow = !o.material.transparent; });
  return g;
}

// ------------------------------------------------------------------ Diesel « Grand-Vent » : nez profilé, bandes de vitesse, calandre chromée
export function buildDieselLoco(tint = '#1e4a8b') {
  const g = new THREE.Group(), k = new Kit(), add = adder(k), len = 9.6;
  const body = mat(tint, { roughness: 0.28, metalness: 0.45 }), cream = mat('#f3e3bd', { roughness: 0.35, metalness: 0.15 }), chrome = mat('#d7dde2', { metalness: 0.95, roughness: 0.18 });
  const iron = MAT.iron(), steel = MAT.steel(), brass = MAT.brass(), glass = MAT.glass(), amber = glow('#ffb347', 2.6), red = glow('#ff3a2a', 2.4);
  chassis(add, len, iron, chrome);
  // caisse : compartiment moteur, ceinture crème, toit arrondi
  add(G.rbox(2.62, 2.05, 7.0, 0.28, 4), body, [0, 2.25, -1.25]);
  add(G.box(2.66, 0.34, 6.6), cream, [0, 2.0, -1.25]);
  for (const y of [1.76, 2.24]) add(G.box(2.68, 0.05, 6.6), chrome, [0, y, -1.25]);
  add(G.cyl(1.31, 1.31, 6.7, 28), body, [0, 2.9, -1.25], [H, 0, 0], [1, 1, 0.55]);
  // nez en obus + moustaches chromées
  add(G.sph(1.31, 28, 20), body, [0, 2.1, 2.45], [0, 0, 0], [1, 0.92, 1.72]);
  add(G.sph(1.325, 28, 8, 0, PI * 2, PI * 0.46, PI * 0.1), cream, [0, 2.1, 2.45], [0, 0, 0], [1, 0.92, 1.725]);
  for (let i = 0; i < 5; i++) { const y = 1.35 + i * 0.13, w = 1.5 - i * 0.16; add(G.tor(w * 0.62, 0.028, 5, 22, PI * 0.7), chrome, [0, y, 3.55 - i * 0.02], [H, 0, PI * 0.15], [1.2, 1.15, 1]); }
  add(G.cyl(0.3, 0.34, 0.5, 20), chrome, [0, 2.72, 4.05], [H, 0, 0]); add(G.tor(0.28, 0.05, 8, 24), brass, [0, 2.72, 4.31]);
  // cabine de conduite : bandeau vitré incliné, montants, toit
  add(G.rbox(2.5, 0.95, 1.9, 0.22, 4), glass, [0, 3.35, 1.55]);
  add(G.rbox(2.58, 0.22, 2.2, 0.1), body, [0, 3.86, 1.45]); add(G.box(2.6, 0.04, 2.1), chrome, [0, 3.76, 1.45]);
  for (const x of [-1.24, 0, 1.24]) add(G.box(0.07, 0.95, 0.09), chrome, [x, 3.35, 2.52]);
  for (const s of [-1, 1]) for (const z of [0.62, 1.55]) add(G.box(0.06, 0.95, 0.08), chrome, [s * 1.26, 3.35, z]);
  // toit : ventilateurs, échappements jumeaux, trompes
  for (const z of [-0.6, -2.0, -3.4]) { add(G.cyl(0.5, 0.55, 0.18, 24), iron, [0, 3.66, z]); add(G.tor(0.5, 0.04, 6, 24), chrome, [0, 3.76, z], [H, 0, 0]); for (let i = 0; i < 6; i++) add(G.box(0.95, 0.02, 0.07), steel, [0, 3.77, z], [0, i * PI / 6, 0]); }
  for (const x of [-0.55, 0.55]) { add(G.cyl(0.13, 0.16, 0.5, 12), chrome, [x, 3.85, -1.3]); add(G.tor(0.13, 0.03, 5, 12), iron, [x, 4.1, -1.3], [H, 0, 0]); }
  for (const x of [-0.3, 0, 0.3]) { add(G.cone(0.1, 0.55, 12), brass, [x, 4.08, 2.0 + Math.abs(x) * -0.5], [-H, 0, 0]); }
  add(G.box(0.8, 0.05, 0.08), iron, [0, 4.0, 1.75]);
  // flancs : grilles d'aération, hublots, plaque, mains courantes, marchepieds
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) { const z = -3.6 + i * 1.5; add(G.tor(0.27, 0.05, 6, 20), chrome, [s * 1.31, 2.72, z], [0, H, 0]); add(G.cyl(0.26, 0.26, 0.03, 20), glass, [s * 1.31, 2.72, z], [0, 0, H]); }
    for (let i = 0; i < 9; i++) add(G.box(0.04, 0.42, 0.07), iron, [s * 1.32, 1.5, -4.2 + i * 0.17]);
    add(G.cyl(0.025, 0.025, 1.6, 6), chrome, [s * 1.38, 2.7, 0.55]);
    for (const [y, z] of [[0.55, 0.55], [0.85, 0.55]]) add(G.box(0.34, 0.05, 0.5), steel, [s * 1.25, y, z]);
    add(G.rbox(0.5, 0.5, 2.6, 0.12), iron, [s * 0.72, 0.62, -0.9]);                       // réservoirs entre les bogies
    add(G.sph(0.09, 10, 8), amber, [s * 0.75, 1.72, 4.28]); add(G.tor(0.1, 0.025, 5, 14), chrome, [s * 0.75, 1.72, 4.3]);
    add(G.box(0.18, 0.12, 0.04), red, [s * 0.9, 1.75, -4.78]);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.5), brassPlate('grandvent', [['GRAND-VENT', 34, 34], ['N° 38', 28, 72]], 256, 96, '#16305a')); pl.position.set(s * 1.345, 2.0, -0.4); pl.rotation.y = s * H; g.add(pl);
  }
  add(G.box(1.0, 1.6, 0.06), iron, [0, 2.2, -4.78]); add(G.box(1.1, 0.06, 0.1), chrome, [0, 3.02, -4.78]);
  for (const z of [-3.2, 2.6]) { add(G.rbox(1.9, 0.36, 2.7, 0.06), iron, [0, 0.62, z]); for (const s of [-1, 1]) add(G.box(0.1, 0.22, 2.5), steel, [s * 0.98, 0.55, z]); }
  g.add(k.build());
  headlight(g, 2.72, 4.34);
  g.userData.wheels = axles(g, [-4.0, -2.4, 1.8, 3.4], 0.5, { spokes: 10, counter: false, paint: '#3a3f46' });
  g.userData.chimney = new THREE.Vector3(0, 4.15, -1.3); g.userData.whistle = new THREE.Vector3(0, 4.1, 2.2);
  return finish(g, len, 1.0, 1.75);
}

// ------------------------------------------------------------------ Locomotive des Bâtisseurs « L'Octave » : huit cheminées, une par monde
export function buildBuilderLoco() {
  const g = new THREE.Group(), k = new Kit(), add = adder(k), len = 11;
  const ivory = mat('#f4ead2', { roughness: 0.22, metalness: 0.25 }), gold = mat('#e9b84e', { metalness: 0.95, roughness: 0.2 }), night = mat('#141b33', { roughness: 0.3, metalness: 0.6 });
  const steel = MAT.steel(), aqua = glow('#7fe9ff', 2.6), glass = mat('#1b2f4a', { metalness: 0.3, roughness: 0.06, emissive: '#3f9fd0', emissiveIntensity: 0.5 });
  chassis(add, len, night, gold);
  // chaudière octogonale (les rivets à huit pans des Bâtisseurs) cerclée d'or
  add(G.cyl(1.12, 1.12, 7.4, 8), ivory, [0, 2.35, 0.9], [H, PI / 8, 0]);
  for (let i = 0; i < 9; i++) add(G.cyl(1.17, 1.17, 0.09, 8), gold, [0, 2.35, -2.7 + i * 0.9], [H, PI / 8, 0]);
  for (let i = 0; i < 8; i++) { const a = i * PI / 4; add(G.box(0.05, 0.05, 7.2), aqua, [Math.sin(a) * 1.06, 2.35 + Math.cos(a) * 1.06, 0.9]); }
  // proue : rosace à huit branches autour du phare
  add(G.cone(1.12, 1.1, 8), night, [0, 2.35, 5.1], [H, PI / 8, 0]);
  for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8; add(G.box(0.1, 1.15, 0.08), gold, [Math.sin(a) * 0.62, 2.35 + Math.cos(a) * 0.62, 4.98], [0.0, 0, -a]); }
  add(G.tor(0.36, 0.08, 8, 8), gold, [0, 2.35, 5.45]);
  for (const s of [-1, 1]) add(G.box(0.08, 0.7, 2.2), gold, [s * 0.7, 0.85, 5.4], [0.25, -s * 0.5, 0]);
  add(G.box(1.7, 0.08, 1.5), night, [0, 0.62, 5.7], [0.3, 0, 0]);
  // huit cheminées, quatre de chaque côté, couronnées de la couleur de leur monde
  const chimneys = [];
  for (let i = 0; i < 8; i++) {
    const s = i % 2 ? 1 : -1, z = 3.9 - Math.floor(i / 2) * 1.35, h = 1.15 + (i % 2 ? 0.0 : 0.12) + Math.floor(i / 2) * 0.12, x = s * 0.62;
    add(G.lathe([[0.17, 0], [0.15, h * 0.6], [0.27, h * 0.92], [0.24, h], [0.12, h]], 8), night, [x, 3.15, z], [0, 0, -s * 0.16]);
    const tx = x + s * 0.16 * h, c = new THREE.Color(BIOMES[i].sun).lerp(new THREE.Color(BIOMES[i].skyBot), 0.6);
    add(G.tor(0.27, 0.05, 6, 8), glow('#' + c.getHexString(), 2.8), [tx, 3.15 + h, z], [H, 0, 0]);
    chimneys.push({ p: new THREE.Vector3(tx, 3.2 + h, z), color: '#' + c.getHexString() });
  }
  // cabine-belvédère : « un visiteur qui roule regarde par la fenêtre »
  add(G.rbox(2.6, 0.9, 2.5, 0.12), ivory, [0, 1.65, -4.05]); add(G.box(2.64, 0.08, 2.5), gold, [0, 2.1, -4.05]);
  add(G.box(2.4, 1.3, 2.3), glass, [0, 2.8, -4.05]);
  for (const s of [-1, 1]) for (const z of [-5.2, -4.05, -2.9]) add(G.box(0.1, 1.4, 0.1), gold, [s * 1.22, 2.8, z]);
  add(G.cyl(1.3, 1.62, 0.5, 8), night, [0, 3.7, -4.05], [0, PI / 8, 0]); add(G.cyl(1.66, 1.66, 0.08, 8), gold, [0, 3.45, -4.05], [0, PI / 8, 0]);
  add(G.sph(0.2, 12, 10), aqua, [0, 4.15, -4.05]);
  for (const s of [-1, 1]) {
    add(G.box(0.4, 0.07, 6.6), night, [s * 1.3, 1.5, 0.6]); add(G.box(0.05, 0.1, 6.6), gold, [s * 1.5, 1.5, 0.6]);
    add(G.tube([[s * 1.2, 1.9, -2.6], [s * 1.35, 2.5, -1], [s * 1.35, 2.5, 2.6], [s * 1.1, 1.9, 4.2]], 0.05, 30, 6), gold);
    for (const y of [0.5, 0.85]) add(G.box(0.36, 0.05, 0.5), steel, [s * 1.25, y, -4.3]);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.6), brassPlate('octave', [["L'OCTAVE", 40, 34], ['8 → 9', 32, 72]], 256, 96, '#141b33')); pl.position.set(s * 1.31, 1.64, -4.05); pl.rotation.y = s * H; g.add(pl);
  }
  g.add(k.build());
  // anneaux armillaires : tournent autour de la chaudière avec la vitesse
  const rings = [];
  for (const [z, R, c] of [[2.5, 1.62, '#ffd27a'], [0.0, 1.7, '#8fe0ff'], [-1.7, 1.62, '#ffd27a']]) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(R, 0.045, 6, 8), glow(c, 2)); m.position.set(0, 2.45, z); m.userData.noCollide = true; g.add(m); rings.push(m);
  }
  headlight(g, 2.35, 5.72, '#dff6ff', 0.26);
  g.userData.wheels = axles(g, [-4.2, -2.4, -0.6, 1.2, 3.0], 0.78, { spokes: 8, counter: false, paint: '#e0b04a' });
  g.userData.chimneys = chimneys; g.userData.chimney = chimneys[0].p; g.userData.whistle = new THREE.Vector3(0, 4.3, -4.05);
  g.userData.tick = (dt, speed) => rings.forEach((m, i) => { m.rotation.z += dt * (0.4 + Math.abs(speed) * 0.08) * (i % 2 ? -1 : 1); });
  return finish(g, len, -4.1, 1.5);
}
