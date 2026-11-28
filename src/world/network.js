import * as THREE from 'three';
import { SECTOR } from './biomes.js';
import { mulberry } from '../util/noise.js';

// L'Octave : graphe de voies. Noeuds + arêtes échantillonnées à pas constant (~2 m).
//
// Règle d'or des jonctions : TOUTES les arêtes qui se rejoignent en un noeud partagent la même droite
// tangente (aux signes près). Un noeud est donc soit un aiguillage (une entrée, deux sorties tangentes),
// soit une simple continuité. Aucune bifurcation « à angle droit » : un train ne peut jamais être
// téléporté ni pivoter brutalement en franchissant un noeud.
export const STEP = 2;

const dirVec = i => new THREE.Vector2(Math.cos(i * SECTOR), -Math.sin(i * SECTOR));
const ringPt = (a, r) => { const d = dirVec(a); return new THREE.Vector2(d.x * r, d.y * r); };
const at = (i, r, side = 0) => {
  const d = dirVec(i), n = new THREE.Vector2(-d.y, d.x);
  return new THREE.Vector2(d.x * r + n.x * side, d.y * r + n.y * side);
};

export const RING_R = 52;      // rayon de la boucle du Moyeu
export const STUB_R = 54.5;    // bout de voie (butoir) du quai
export const MERGE_R = 100;    // aiguillage où le raccord de l'anneau rejoint la voie du quai
export const CONN_ARC = 22;    // distance (le long de l'anneau) entre l'aiguillage d'anneau et l'axe du quai

// Hermite cubique par morceaux : passe par les points de contrôle, tangentes imposées aux extrémités.
function hermite(ctrl, tA, tB, k0, k1) {
  const n = ctrl.length, m = [];
  for (let i = 0; i < n; i++) {
    if (i === 0) m.push(tA.clone().multiplyScalar(ctrl[0].distanceTo(ctrl[1]) * k0));
    else if (i === n - 1) m.push(tB.clone().multiplyScalar(ctrl[n - 1].distanceTo(ctrl[n - 2]) * k1));
    else m.push(ctrl[i + 1].clone().sub(ctrl[i - 1]).multiplyScalar(0.5));
  }
  const dense = [];
  for (let i = 0; i < n - 1; i++) {
    const p0 = ctrl[i], p1 = ctrl[i + 1], m0 = m[i], m1 = m[i + 1];
    const c = p0.distanceTo(p1), N = Math.max(8, Math.ceil(c / 1.5));
    for (let j = (i === 0 ? 0 : 1); j <= N; j++) {
      const t = j / N, t2 = t * t, t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
      dense.push(new THREE.Vector3(h00 * p0.x + h10 * m0.x + h01 * p1.x + h11 * m1.x, 0, h00 * p0.y + h10 * m0.y + h01 * p1.y + h11 * m1.y));
    }
  }
  return dense;
}
// ré-échantillonnage à pas constant (longueur d'arc)
function respace(dense) {
  const acc = [0];
  for (let i = 1; i < dense.length; i++) acc.push(acc[i - 1] + dense[i].distanceTo(dense[i - 1]));
  const L = acc[acc.length - 1], n = Math.max(2, Math.ceil(L / STEP)), pts = [];
  let j = 0;
  for (let k = 0; k <= n; k++) {
    const d = L * k / n;
    while (j < dense.length - 2 && acc[j + 1] < d) j++;
    const f = (d - acc[j]) / ((acc[j + 1] - acc[j]) || 1);
    pts.push(dense[j].clone().lerp(dense[j + 1], Math.max(0, Math.min(1, f))));
  }
  pts[0].copy(dense[0]); pts[n].copy(dense[dense.length - 1]);
  return { pts, L, n };
}

// ---- géométrie exacte : arcs + alignements (rayon de courbure garanti)
const V2 = (x, y) => new THREE.Vector2(x, y);
const nrmH = h => V2(-Math.sin(h), Math.cos(h)); // normale « + » (sens trigo de h)
// suite d'arcs [signe (+1 = h croissant), rayon, angle en degrés] ; rayon 0 = alignement de longueur `angle`
function arcs(P, h, list) {
  const out = [new THREE.Vector3(P.x, 0, P.y)]; let x = P.x, z = P.y;
  for (const [sg, R, A] of list) {
    if (!R) { const n = Math.ceil(A / 0.5); for (let k = 1; k <= n; k++) out.push(new THREE.Vector3(x + Math.cos(h) * A * k / n, 0, z + Math.sin(h) * A * k / n)); x += Math.cos(h) * A; z += Math.sin(h) * A; continue; }
    const a = A * Math.PI / 180, c = V2(x, z).addScaledVector(nrmH(h), sg * R), n = Math.ceil(R * a / 0.5);
    for (let k = 1; k <= n; k++) { const hh = h + sg * a * k / n, q = c.clone().addScaledVector(nrmH(hh), -sg * R); out.push(new THREE.Vector3(q.x, 0, q.y)); }
    h += sg * a; const q = c.clone().addScaledVector(nrmH(h), -sg * R); x = q.x; z = q.y;
  }
  return out;
}
const TAU = Math.PI * 2, pmod = a => ((a % TAU) + TAU) % TAU;
// chemin de Dubins CSC (s1, s2 = sens des deux arcs) de (P0, h0) à (P1, h1), rayon R ; null si impossible
function dubins(P0, h0, P1, h1, R, s1, s2) {
  const C0 = P0.clone().addScaledVector(nrmH(h0), s1 * R), C1 = P1.clone().addScaledVector(nrmH(h1), s2 * R), D = C1.clone().sub(C0), Dl = D.length(), phi = Math.atan2(D.y, D.x);
  let hs;
  if (s1 === s2) hs = phi; else { if (Dl < 2 * R) return null; hs = phi + Math.asin(2 * s1 * R / Dl); }
  const T0 = C0.clone().addScaledVector(nrmH(hs), -s1 * R), T1 = C1.clone().addScaledVector(nrmH(hs), -s2 * R);
  const a1 = pmod(s1 * (hs - h0)), a2 = pmod(s2 * (h1 - hs)), l = T1.distanceTo(T0);
  const pts = arcs(P0, h0, [[s1, R, a1 * 180 / Math.PI], [0, 0, l], [s2, R, a2 * 180 / Math.PI]]);
  pts.len = R * (a1 + a2) + l; return pts;
}
function dubinsBest(P0, h0, P1, h1, R) {
  let best = null;
  for (const [a, b] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) { const p = dubins(P0, h0, P1, h1, R, a, b); if (p && (!best || p.len < best.len)) best = p; }
  return best;
}

export class Network {
  constructor(seed = 7) {
    this.nodes = new Map();
    this.edges = [];
    this.rnd = mulberry(seed);
    this.build();
  }

  node(id, p, meta = {}) { const n = { id, p, edges: [], ...meta }; this.nodes.set(id, n); return n; }

  // Arête lissée entre a et b. tA = cap en quittant a, tB = cap en arrivant en b (vecteurs 2D unitaires).
  edge(a, b, opts = {}) {
    const A = this.nodes.get(a), B = this.nodes.get(b);
    const chord = B.p.clone().sub(A.p), len = chord.length(), dir = chord.clone().normalize(), nrm = new THREE.Vector2(-dir.y, dir.x);
    const tA = (opts.tA || dir).clone().normalize(), tB = (opts.tB || dir).clone().normalize();
    const ctrl = [A.p.clone()];
    if (opts.via) { // points de passage imposés (boucles, épis, liaisons) au lieu du tremblé aléatoire
      for (const v of opts.via) ctrl.push(v.clone());
      ctrl.push(B.p.clone());
      const { pts, L, n } = respace(hermite(ctrl, tA, tB, opts.k0 ?? opts.k ?? 1.0, opts.k1 ?? opts.k ?? 1.0));
      return this.addEdge(a, b, pts, L, n, tA, tB, opts);
    }
    const segs = opts.straight ? 1 : Math.max(2, Math.round(len / (opts.ctrlStep || 140)));
    for (let k = 1; k < segs; k++) {
      const t = k / segs;
      const w = (opts.wobble ?? 30) * Math.sin(t * Math.PI);
      const q = A.p.clone().lerp(B.p, t).addScaledVector(nrm, (this.rnd() * 2 - 1) * w);
      ctrl.push(q);
    }
    ctrl.push(B.p.clone());
    const { pts, L, n } = respace(hermite(ctrl, tA, tB, opts.k0 ?? opts.k ?? 1.0, opts.k1 ?? opts.k ?? 1.0));
    return this.addEdge(a, b, pts, L, n, tA, tB, opts);
  }

  // arc exact de cercle (anneau) du noeud a vers le noeud b
  arc(a, b, r, p0, p1, opts = {}) {
    const L = Math.abs(p1 - p0) * r, n = Math.max(2, Math.ceil(L / STEP)), pts = [];
    for (let k = 0; k <= n; k++) { const q = p0 + (p1 - p0) * k / n; pts.push(new THREE.Vector3(Math.cos(q) * r, 0, Math.sin(q) * r)); }
    const sg = Math.sign(p1 - p0), tg = q => new THREE.Vector2(-Math.sin(q) * sg, Math.cos(q) * sg);
    return this.addEdge(a, b, pts, L, n, tg(p0), tg(p1), opts);
  }

  addEdge(a, b, pts, L, n, tA, tB, opts) {
    const A = this.nodes.get(a), B = this.nodes.get(b);
    const e = { id: this.edges.length, a, b, pts, len: L, step: L / n, kind: opts.kind || 'main', biome: opts.biome ?? -1, brA: !!opts.brA, brB: !!opts.brB,
      tA: new THREE.Vector3(tA.x, 0, tA.y).normalize(), tB: new THREE.Vector3(tB.x, 0, tB.y).normalize() };
    this.edges.push(e);
    A.edges.push(e.id); B.edges.push(e.id);
    return e;
  }

  build() {
    const OPEN = [4, 5]; // mondes historiques (géométrie figée : ville, tsunami gelé, quêtes)
    const psi = i => -i * SECTOR; // angle polaire (x = cos, z = sin) de l'axe du monde i
    const ringP = (p, r = RING_R) => new THREE.Vector2(Math.cos(p) * r, Math.sin(p) * r);
    // --- Moyeu : anneau continu A_i -> A_{i+1} (cercle exact) ; A_i est l'aiguillage d'entrée du quai i
    const dA = CONN_ARC / RING_R;
    for (let i = 0; i < 8; i++) this.node(`A${i}`, ringP(psi(i) + dA), { kind: 'switch', world: i });
    for (let i = 0; i < 8; i++) this.arc(`A${i}`, `A${(i + 1) % 8}`, RING_R, psi(i) + dA, psi(i + 1) + dA, { kind: 'ring' });
    for (let i = 0; i < 8; i++) {
      const u = dirVec(i);
      this.node(`H${i}`, at(i, STUB_R), { kind: 'hub', world: i });      // butoir du quai
      this.node(`S${i}`, at(i, MERGE_R), { kind: 'junction', world: i }); // jonction quai / anneau / voie du monde
      // quai : voie droite radiale, du butoir à l'aiguillage
      this.edge(`H${i}`, `S${i}`, { tA: u, tB: u, straight: true, kind: 'main', biome: i });
      // raccord anneau -> voie du monde : tangent à l'anneau en A_i, tangent à l'axe du quai en S_i
      const ringT = this.edges.find(e => e.a === `A${i}` && e.kind === 'ring');
      this.edge(`A${i}`, `S${i}`, { tA: new THREE.Vector2(ringT.tA.x, ringT.tA.z), tB: u, straight: true, kind: 'ring', k: 1.15, brA: true, brB: true });
    }
    // --- voies des deux mondes ouverts : S -> J -> K -> T ; J et K sont des aiguillages (raccords labyrinthe)
    const R = { 4: { J: 520, K: 1200 }, 5: { J: 850, K: 980 } };
    for (const i of OPEN) {
      this.node(`J${i}`, at(i, R[i].J), { kind: 'junction', world: i });
      this.node(`K${i}`, at(i, R[i].K), { kind: 'junction', world: i });
      this.node(`T${i}`, at(i, 1320), { kind: 'terminus', world: i });
    }
    for (const i of OPEN) {
      const u = dirVec(i);
      this.edge(`S${i}`, `J${i}`, { tA: u, tB: u, wobble: 26, biome: i });
      this.edge(`J${i}`, `K${i}`, { tA: u, tB: u, wobble: 40, biome: i });
      this.edge(`K${i}`, `T${i}`, { tA: u, tB: u, wobble: i === 4 ? 14 : 30, biome: i });
    }
    // Croisements labyrinthe Western <-> Gelure : deux liaisons à aiguillages tangents (sens sortant)
    this.edge('J4', 'J5', { tA: dirVec(4), tB: dirVec(5), straight: true, kind: 'link', k0: 1.4, k1: 1.0, brA: true, brB: true });
    this.edge('K5', 'K4', { tA: dirVec(5), tB: dirVec(4), straight: true, kind: 'link', k0: 1.4, k1: 0.8, brA: true, brB: true });
    this.labyrinth();
    this.ceinture();
  }

  // Coupe l'arête e (géométrie inchangée) au point le plus proche du rayon r : crée le noeud `id` (aiguillage).
  split(e, r, id, meta) {
    let k = 1, bd = 1e9;
    for (let j = 1; j < e.pts.length - 1; j++) { const d = Math.abs(Math.hypot(e.pts[j].x, e.pts[j].z) - r); if (d < bd) { bd = d; k = j; } }
    const P = e.pts, t = new THREE.Vector2(P[k + 1].x - P[k - 1].x, P[k + 1].z - P[k - 1].z).normalize();
    this.node(id, new THREE.Vector2(P[k].x, P[k].z), meta);
    const B = this.nodes.get(e.b), tail = P.slice(k).map(v => v.clone()), oldB = e.b, tB = e.tB.clone();
    e.pts = P.slice(0, k + 1); e.len = k * e.step; e.b = id; e.tB = new THREE.Vector3(t.x, 0, t.y);
    B.edges.splice(B.edges.indexOf(e.id), 1);
    this.nodes.get(id).edges.push(e.id);
    const e2 = this.addEdge(id, oldB, tail, (tail.length - 1) * e.step, tail.length - 1, t, new THREE.Vector2(tB.x, tB.z), { kind: e.kind, biome: e.biome });
    return { node: this.nodes.get(id), t, e1: e, e2 };
  }

  // --- Labyrinthe : les 8 mondes ouverts. Chaque monde : voie principale S -> P -> Q -> R -> U -> V -> T (terminus),
  // une boucle (P -> R, côté du monde précédent), une liaison sortante Q_i -> U_{i+1}, un épi en impasse (V -> D, butoir).
  // Côté « + » (normale gauche de l'axe) = vers le monde i-1 ; côté « - » = vers le monde i+1.
  // Les mondes 4 et 5 gardent leurs voies d'origine : on les COUPE (géométrie inchangée) pour y poser des aiguillages.
  labyrinth() {
    const rnd = mulberry(1301), v2 = (i, r, s) => at(i, r, s);
    const NEW = [0, 1, 2, 3, 6, 7];
    const R = { P: 330, Q: 560, R: 790, U: 1000, V: 1110, T: 1320 };
    for (const i of NEW) {
      const u = dirVec(i), seq = ['S', 'P', 'Q', 'R', 'U', 'V', 'T'];
      for (const s of seq.slice(1)) this.node(`${s}${i}`, at(i, R[s]), { kind: s === 'T' ? 'terminus' : 'junction', world: i });
      for (let j = 0; j < seq.length - 1; j++) {
        const a = seq[j], b = seq[j + 1], loopSeg = a === 'P' || a === 'Q';
        const len = R[b] - (R[a] ?? 100), w = loopSeg ? 10 : 24, mid = [];
        // tremblé déterministe (rnd propre au labyrinthe : n'altère pas les voies historiques)
        const segs = Math.max(1, Math.round(len / 120));
        for (let k = 1; k < segs; k++) { const o = (rnd() * 2 - 1) * w * Math.sin(k / segs * Math.PI); mid.push(v2(i, (R[a] ?? 100) + len * k / segs, a === 'V' ? Math.abs(o) + 6 : o)); } // V -> T : s'écarte de l'épi (côté -)
        this.edge(`${a}${i}`, `${b}${i}`, { tA: u, tB: u, via: mid, biome: i });
      }
      // boucle de contournement P -> R (côté +)
      this.edge(`P${i}`, `R${i}`, { tA: u, tB: u, via: [v2(i, 470, 52), v2(i, 560, 72), v2(i, 650, 52)], biome: i, kind: 'branch', brA: true, brB: true });
      // épi en impasse V -> D (côté -)
      const D = at(i, 1300, -78);
      this.node(`D${i}`, D, { kind: 'spur', world: i });
      const dt = D.clone().sub(at(i, 1215, -34)).normalize();
      this.edge(`V${i}`, `D${i}`, { tA: u, tB: dt, via: [v2(i, 1215, -34)], biome: i, kind: 'branch', brA: true });
    }
    // monde 4 (Western) : boucle X4 -> Y4 côté +, arrivée de la liaison du monde 3 en N4
    const eSJ4 = this.edges.find(e => e.a === 'S4' && e.b === 'J4'), eJK4 = this.edges.find(e => e.a === 'J4' && e.b === 'K4');
    this.split(eSJ4, 300, 'X4', { kind: 'junction', world: 4 });
    const y4 = this.split(eJK4, 840, 'Y4', { kind: 'junction', world: 4 });
    this.split(y4.e2, 1010, 'N4', { kind: 'junction', world: 4 });
    // monde 5 (Gelure) : boucle P5 -> R5 côté +, départ de la liaison vers le monde 6 en Q5
    const eSJ5 = this.edges.find(e => e.a === 'S5' && e.b === 'J5');
    const p5 = this.split(eSJ5, 240, 'P5', { kind: 'junction', world: 5 });
    const q5 = this.split(p5.e2, 480, 'Q5', { kind: 'junction', world: 5 });
    this.split(q5.e2, 700, 'R5', { kind: 'junction', world: 5 });
    const tg = id => { const n = this.nodes.get(id), e = this.edges[n.edges.find(x => this.edges[x].kind === 'main' && this.edges[x].a === id)]; return new THREE.Vector2(e.tA.x, e.tA.z); };
    this.edge('X4', 'Y4', { tA: tg('X4'), tB: tg('Y4'), via: [v2(4, 440, 40), v2(4, 560, 54), v2(4, 690, 66)], biome: 4, kind: 'branch', brA: true, brB: true });
    this.edge('P5', 'R5', { tA: tg('P5'), tB: tg('R5'), via: [v2(5, 380, 48), v2(5, 480, 68), v2(5, 590, 50)], biome: 5, kind: 'branch', brA: true, brB: true });
    // liaisons entre mondes voisins (sens sortant) : Q_i -> U_{i+1}
    const linkTo = { 0: 'U1', 1: 'U2', 2: 'U3', 3: 'N4', 5: 'U6', 6: 'U7', 7: 'U0' };
    for (const [i, dst] of Object.entries(linkTo)) {
      const src = `Q${i}`;
      this.edge(src, dst, { tA: tg(src), tB: tg(dst), straight: true, kind: 'link', k0: 1.3, k1: 1.0, brA: true, brB: true });
    }
  }

  // --- La Grande Ceinture + raquettes de retournement (plus jamais besoin de « R » pour repartir).
  // Mondes du labyrinthe (0,1,2,3,6,7), repère local (r le long de l'axe, s latéral, + vers le monde i-1) :
  //  * V_i (1110) : 4 voies — ligne, épi (côté -, sortant) et départ de la Ceinture (côté -, ENTRANT) vers le monde i+1 ;
  //  * L_i (1060) : arrivée de la Ceinture depuis le monde i-1 (côté +, sortant) + retour de la raquette du terminus ;
  //  * O_i (1235) : départ de la raquette du terminus (côté +), le bout de voie T_i (butoir) reste en ligne droite ;
  //  * X_i : l'épi se termine en boucle (ballon) X_i -> D_i -> X_i au lieu d'un butoir.
  // Tour du monde sans marche arrière : arrivée sortante en L_i -> raquette (ou terminus/épi) -> retour entrant -> V_i -> Ceinture.
  // Géométrie exacte (arcs de cercle R >= 60 m + alignements, chemins de Dubins) : aucun rayon trop serré.
  ceinture() {
    const v2 = (i, r, s) => at(i, r, s), V = (x, y) => new THREE.Vector2(x, y), hd = t => Math.atan2(t.y, t.x);
    const mainOut = id => { const n = this.nodes.get(id); const e = this.edges[n.edges.find(x => this.edges[x].kind === 'main' && this.edges[x].a === id)]; return V(e.tA.x, e.tA.z); };
    const mainE = (a, b) => this.edges.find(e => e.a === a && e.b === b);
    const NEW = [0, 1, 2, 3, 6, 7];
    for (const i of NEW) {
      const u = dirVec(i);
      // épi -> ballon : X_i -> D_i (moitié gauche) et D_i -> X_i (moitié droite)
      const sp = mainE(`V${i}`, `D${i}`), D = this.nodes.get(`D${i}`);
      D.edges.splice(D.edges.indexOf(sp.id), 1);
      const X = v2(i, 1190, -32), tX = v2(i, 1240, -82).sub(X).normalize();
      this.node(`X${i}`, X, { kind: 'junction', world: i });
      sp.b = `X${i}`; this.nodes.get(`X${i}`).edges.push(sp.id);
      this.retrace(sp, { tA: u, tB: tX, via: [v2(i, 1150, -8)] });
      const half = arcs(X, hd(tX), [[-1, 62, 60], [1, 62, 150]]);
      D.p.copy(V(half[half.length - 1].x, half[half.length - 1].z));
      this.pathEdge(`X${i}`, `D${i}`, half, { biome: i, kind: 'branch', brA: true });
      const back = arcs(D.p, hd(tX) + Math.PI / 2, [[1, 62, 150], [-1, 62, 60]]);
      this.pathEdge(`D${i}`, `X${i}`, back, { biome: i, kind: 'branch', brB: true });
      // raquette du terminus (côté +) : O_i -> L_i
      const o = this.split(mainE(`V${i}`, `T${i}`), 1235, `O${i}`, { kind: 'junction', world: i });
      const l = this.split(mainE(`U${i}`, `V${i}`), 1060, `L${i}`, { kind: 'junction', world: i });
      this.pathEdge(`O${i}`, `L${i}`, dubins(o.node.p, hd(o.t), l.node.p, hd(l.t) + Math.PI, 64, 1, -1), { biome: i, kind: 'branch', brA: true, brB: true });
    }
    // Ceinture : V_i (sortie entrante côté -) -> L_{i+1} (arrivée sortante côté +), par un point de passage tangent au cercle r = RB
    for (const i of NEW) {
      const j = (i + 1) % 8; if (!NEW.includes(j)) continue;
      const pV = this.nodes.get(`V${i}`).p, pL = this.nodes.get(`L${j}`).p, hV = hd(mainOut(`V${i}`)) + Math.PI, hL = hd(mainOut(`L${j}`));
      const am = -(i + 0.5) * SECTOR, RB = 1040, M = V(Math.cos(am) * RB, Math.sin(am) * RB), hM = am - Math.PI / 2; // sens horaire (vers i+1)
      const p1 = dubinsBest(pV, hV, M, hM, 70), p2 = dubinsBest(M, hM, pL, hL, 70);
      this.pathEdge(`V${i}`, `L${j}`, [...p1, ...p2.slice(1)], { biome: -1, kind: 'belt', brA: true, brB: true });
    }
  }
  // arête depuis une polyligne dense (géométrie déjà exacte)
  pathEdge(a, b, dense, opts) {
    const { pts, L, n } = respace(dense);
    const tA = V2(pts[1].x - pts[0].x, pts[1].z - pts[0].z).normalize(), tB = V2(pts[n].x - pts[n - 1].x, pts[n].z - pts[n - 1].z).normalize();
    return this.addEdge(a, b, pts, L, n, tA, tB, opts);
  }
  // re-trace la géométrie d'une arête existante (mêmes noeuds) avec de nouveaux points de passage
  retrace(e, opts) {
    const A = this.nodes.get(e.a), B = this.nodes.get(e.b), ctrl = [A.p.clone(), ...opts.via.map(v => v.clone()), B.p.clone()];
    const { pts, L, n } = respace(hermite(ctrl, opts.tA, opts.tB, 1, 1));
    e.pts = pts; e.len = L; e.step = L / n; e.tA = new THREE.Vector3(opts.tA.x, 0, opts.tA.y).normalize(); e.tB = new THREE.Vector3(opts.tB.x, 0, opts.tB.y).normalize();
  }

  // Applique une hauteur à chaque échantillon (lissée) via la fonction fournie.
  applyHeights(heightFn) {
    for (const e of this.edges) {
      const raw = e.pts.map(p => heightFn(p.x, p.z));
      const W = 18;
      for (let k = 0; k < e.pts.length; k++) {
        let s = 0, c = 0;
        for (let j = -W; j <= W; j++) { const q = raw[k + j]; if (q !== undefined) { s += q; c++; } }
        e.pts[k].y = s / c + 0.6;
      }
    }
    // raccorder les noeuds (même hauteur aux extrémités, pente nulle au noeud)
    for (const n of this.nodes.values()) {
      let s = 0, c = 0;
      for (const id of n.edges) { const e = this.edges[id]; const p = e.a === n.id ? e.pts[0] : e.pts[e.pts.length - 1]; s += p.y; c++; }
      n.y = s / c;
      for (const id of n.edges) {
        const e = this.edges[id], first = e.a === n.id;
        const len = e.pts.length, span = Math.min(25, len);
        for (let k = 0; k < span; k++) {
          const idx = first ? k : len - 1 - k, t = k / span;
          const w = t * t * (3 - 2 * t);
          e.pts[idx].y = n.y * (1 - w) + e.pts[idx].y * w;
        }
      }
    }
    this.limitGrades();
    this.computeTangents();
    this.buildIndex();
  }

  // Rampes trop raides (> 10 %) : profil ramené vers ~7 % (moyenne des enveloppes déblai / remblai à pente bornée),
  // extrémités inchangées (raccord aux noeuds). Le terrain suit le ballast (terrain.shapeAt), donc rien à reprendre ailleurs.
  // Voies du Western / de la Gelure (tsunami, ville) exclues : leurs hauteurs sont calibrées pour la vague.
  limitGrades(maxG = 0.10, target = 0.07) {
    const keep = new Set(['K5-T5', 'K5-K4', 'J4-J5', 'K4-T4']);
    for (const e of this.edges) {
      if (keep.has(e.a + '-' + e.b) || keep.has(e.b + '-' + e.a)) continue;
      if ([e.a, e.b].some(n => n === 'Q1') || (e.a === 'P1' && e.b !== 'S1') || (e.b === 'P1' && e.a !== 'S1')) continue; // faisceau P1/Q1 : voies parallèles/croisées, profil d'origine conservé (dégagement)
      const P = e.pts, n = P.length; if (n < 12) continue;
      const W = 5, grade = () => { let g = 0; for (let k = W; k < n; k++) g = Math.max(g, Math.abs(P[k].y - P[k - W].y) / (W * e.step)); return g; };
      if (grade() <= maxG) continue;
      const y = P.map(p => p.y), d = target * e.step, lo = y.slice(), hi = y.slice();
      for (let k = 1; k < n; k++) { lo[k] = Math.min(lo[k], lo[k - 1] + d); hi[k] = Math.max(hi[k], hi[k - 1] - d); }
      for (let k = n - 2; k >= 0; k--) { lo[k] = Math.min(lo[k], lo[k + 1] + d); hi[k] = Math.max(hi[k], hi[k + 1] - d); }
      const z = lo.map((v, k) => (v + hi[k]) / 2), d0 = y[0] - z[0], d1 = y[n - 1] - z[n - 1];
      for (let k = 0; k < n; k++) { const t = k / (n - 1); P[k].y = z[k] + d0 * (1 - t) + d1 * t; }
    }
  }

  // tangentes unitaires 3D à chaque échantillon : différences centrées, caps imposés aux extrémités (continuité aux noeuds)
  computeTangents() {
    for (const e of this.edges) {
      const P = e.pts, n = P.length; e.tan = [];
      for (let k = 0; k < n; k++) {
        const t = new THREE.Vector3();
        if (k === 0) t.set(e.tA.x, 0, e.tA.z);
        else if (k === n - 1) t.set(e.tB.x, 0, e.tB.z);
        else t.subVectors(P[k + 1], P[k - 1]).normalize();
        e.tan.push(t);
      }
    }
  }

  buildIndex() {
    this.grid = new Map();
    const C = 16;
    this.cell = C;
    for (const e of this.edges) e.pts.forEach((p, k) => {
      const key = `${Math.floor(p.x / C)},${Math.floor(p.z / C)}`;
      if (!this.grid.has(key)) this.grid.set(key, []);
      this.grid.get(key).push([e.id, k]);
    });
  }

  // Point de voie le plus proche (rayon ~ 32 m)
  nearest(x, z, maxD = 32) {
    const C = this.cell, cx = Math.floor(x / C), cz = Math.floor(z / C), R = Math.ceil(maxD / C);
    let best = null, bd = maxD * maxD;
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
      const l = this.grid.get(`${cx + i},${cz + j}`); if (!l) continue;
      for (const [eid, k] of l) { const p = this.edges[eid].pts[k]; const d = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (d < bd) { bd = d; best = { edge: eid, k, d: Math.sqrt(d), y: p.y, dist: k * this.edges[eid].step }; } }
    }
    return best;
  }

  // Position + tangente (continue, interpolée) à distance s sur une arête
  sample(eid, s, outP, outT) {
    const e = this.edges[eid];
    const f = Math.max(0, Math.min(e.pts.length - 1.0001, s / e.step));
    const k = Math.floor(f), t = f - k;
    const a = e.pts[k], b = e.pts[k + 1];
    outP.copy(a).lerp(b, t);
    if (outT) {
      if (e.tan) outT.copy(e.tan[k]).lerp(e.tan[k + 1], t).normalize();
      else outT.copy(b).sub(a).normalize();
    }
    return outP;
  }

  // Cap de déplacement en arrivant au noeud par l'arête e
  arriveT(e, nodeId) { return e.b === nodeId ? e.tB : e.tA.clone().negate(); }
  // Cap de déplacement en quittant le noeud par l'arête e
  leaveT(e, nodeId) { return e.a === nodeId ? e.tA : e.tB.clone().negate(); }

  // Sorties possibles à un noeud quand on arrive depuis l'arête `fromEdge`.
  // dot = continuité de cap (1 = tangent) ; lat = décalage latéral à ~24 m (>0 à droite du sens de marche).
  exits(nodeId, fromEdge) {
    const n = this.nodes.get(nodeId), fe = this.edges[fromEdge];
    const inT = this.arriveT(fe, nodeId), rx = -inT.z, rz = inT.x;
    const np = n.p;
    return n.edges.filter(id => id !== fromEdge).map(id => {
      const e = this.edges[id], outT = this.leaveT(e, nodeId);
      const k = Math.min(12, e.pts.length - 1), q = e.a === nodeId ? e.pts[k] : e.pts[e.pts.length - 1 - k];
      const lat = (q.x - np.x) * rx + (q.z - np.y) * rz;
      return { edge: id, dot: inT.x * outT.x + inT.z * outT.z, lat, branch: e.a === nodeId ? e.brA : e.brB };
    }).sort((a, b) => (b.dot - a.dot) || (Math.abs(a.lat) - Math.abs(b.lat)));
  }
}
