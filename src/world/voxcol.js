import * as THREE from 'three';

import { sectorIndex } from './biomes.js';

// Tous les mondes sont accessibles à pied (les 6 mondes rallumés aussi) : seul le bord de la carte est hors jeu.
const reachable = (x, z) => Math.hypot(x, z) < 1400;
// Construit tout de suite : le Moyeu et les mondes d'origine (Ouest=4, Gelure=5). Les 6 mondes rallumés sont
// voxélisés ensuite par tranches de quelques ms (pas de longue attente au chargement) : VOX.ready / VOX.whenReady().
const NEAR = (x, z) => Math.hypot(x, z) < 245 || [4, 5].includes(sectorIndex(x, z));

// Collision « géométrie réelle » : on échantillonne la surface de TOUS les modèles statiques affichés
// et on range, par colonne de 25 cm, les intervalles de hauteur occupés. Ce que tu vois est solide,
// sans aucun collider posé à la main. Le joueur et la caméra interrogent ces colonnes.
const CELL = 0.3, MERGE = 0.32;
const KEYS = 40000;
const key = (ix, iz) => (ix + 20000) * KEYS + (iz + 20000);

export class VoxelCollision {
  static _t1 = new THREE.Vector3(); static _t2 = new THREE.Vector3();
  constructor() { this.cols = new Map(); this.points = 0; this.meshes = 0; this.ready = false; this._wait = []; }

  _add(x, y, z) {
    const k = key(Math.floor(x / CELL), Math.floor(z / CELL));
    const cols = this.cols || this.extra;
    let iv = cols.get(k);
    if (!iv) { cols.set(k, [y, y]); this.points++; return; }
    for (let i = 0; i < iv.length; i += 2) {
      if (y >= iv[i] - MERGE && y <= iv[i + 1] + MERGE) { if (y < iv[i]) iv[i] = y; if (y > iv[i + 1]) iv[i + 1] = y; this.points++; return; }
    }
    iv.push(y, y); this.points++;
  }

  // intervalle plein [y0, y1] dans la colonne de (x, z)
  _addSpan(x, y0, y1, z) {
    const k = key(Math.floor(x / CELL), Math.floor(z / CELL));
    const cols = this.cols || this.extra;
    let iv = cols.get(k);
    if (!iv) { cols.set(k, [y0, y1]); return; }
    for (let i = 0; i < iv.length; i += 2) if (y1 >= iv[i] - MERGE && y0 <= iv[i + 1] + MERGE) { iv[i] = Math.min(iv[i], y0); iv[i + 1] = Math.max(iv[i + 1], y1); return; }
    iv.push(y0, y1);
  }

  // Parcourt les triangles d'une géométrie et appelle emit(x,y,z) (espace local) sur une grille de pas `spacing`.
  static walk(geo, spacing, emit, triOk = null) {
    const pos = geo.attributes.position, idx = geo.index;
    const n = idx ? idx.count : pos.count;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let t = 0; t + 2 < n; t += 3) {
      const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
      a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); c.fromBufferAttribute(pos, i2);
      if (triOk && !triOk(a, b, c)) continue;
      // balayage par rangées parallèles au plus long côté : nb de points ~ aire / pas² (pas de surcoût sur les triangles effilés)
      let A = a, B = b, C = c;
      const ab = a.distanceTo(b), bc = b.distanceTo(c), ca = c.distanceTo(a);
      if (ab >= bc && ab >= ca) { A = c; B = a; C = b; } else if (ca >= ab && ca >= bc) { A = b; B = c; C = a; }
      const base = B.distanceTo(C); if (base < 1e-6) continue;
      const cr = VoxelCollision._t1.subVectors(B, A).cross(VoxelCollision._t2.subVectors(C, A)).length();
      const h = cr / base;
      const nr = Math.min(2000, Math.max(1, Math.ceil(h / spacing)));
      for (let r = 0; r <= nr; r++) {
        const t = r / nr, len = base * t, nc = Math.min(4000, Math.max(1, Math.ceil(len / spacing)));
        const p0x = A.x + (B.x - A.x) * t, p0y = A.y + (B.y - A.y) * t, p0z = A.z + (B.z - A.z) * t;
        const p1x = A.x + (C.x - A.x) * t, p1y = A.y + (C.y - A.y) * t, p1z = A.z + (C.z - A.z) * t;
        for (let q = 0; q <= nc; q++) { const u = q / nc; emit(p0x + (p1x - p0x) * u, p0y + (p1y - p0y) * u, p0z + (p1z - p0z) * u); }
      }
    }
  }
  static area(geo) {
    const pos = geo.attributes.position, idx = geo.index, n = idx ? idx.count : pos.count;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let A = 0;
    for (let t = 0; t + 2 < n; t += 3) { a.fromBufferAttribute(pos, idx ? idx.getX(t) : t); b.fromBufferAttribute(pos, idx ? idx.getX(t + 1) : t + 1); c.fromBufferAttribute(pos, idx ? idx.getX(t + 2) : t + 2); A += b.sub(a).cross(c.sub(a)).length() / 2; }
    return A;
  }
  // échantillons locaux mis en cache (géométries instanciées, petites)
  // (pas LOCAL : divisé par l'échelle des instances, sinon une instance agrandie x6 n'est échantillonnée que tous les 1,5 m)
  static samples(geo, spacing, yMax = 3.2) {
    const c = geo.userData._smpM || (geo.userData._smpM = new Map()), k = 'p' + spacing.toFixed(4) + '/' + yMax.toFixed(2);
    if (c.has(k)) return c.get(k);
    const sc = Math.max(spacing, Math.sqrt(VoxelCollision.area(geo) / 120000));
    const out = []; VoxelCollision.walk(geo, sc, (x, y, z) => { if (y < yMax) out.push(x, y, z); });
    const arr = new Float32Array(out); c.set(k, arr); return arr;
  }

  static samplesFull(geo, spacing) {
    const c = geo.userData._smpM || (geo.userData._smpM = new Map()), k = 'f' + spacing.toFixed(4);
    if (c.has(k)) return c.get(k);
    const sc = Math.max(spacing, Math.sqrt(VoxelCollision.area(geo) / 300000));
    const out = []; VoxelCollision.walk(geo, sc, (x, y, z) => out.push(x, y, z));
    const arr = new Float32Array(out); c.set(k, arr); return arr;
  }
  _addSamples(smp, m, capY = Infinity, fillFrom = null) {
    const e = m.elements;
    for (let i = 0; i < smp.length; i += 3) {
      const X = smp[i], Y = smp[i + 1], Z = smp[i + 2];
      const y = e[1] * X + e[5] * Y + e[9] * Z + e[13];
      if (y > capY) continue;
      if (fillFrom !== null) this._addSpan(e[0] * X + e[4] * Y + e[8] * Z + e[12], Math.min(fillFrom, y), y, e[2] * X + e[6] * Y + e[10] * Z + e[14]); // (géométrie centrée : le bas du volume est sous l'origine)
      else this._add(e[0] * X + e[4] * Y + e[8] * Z + e[12], y, e[2] * X + e[6] * Y + e[10] * Z + e[14]);
    }
  }

  // Construit à partir de la scène. `exclude` : Set d'objets (et leurs descendants) à ignorer.
  // Partie proche (Moyeu, Ouest, Gelure) tout de suite ; les mondes rallumés ensuite, par tranches (voir NEAR).
  build(scene, exclude, { defer = true } = {}) {
    const t0 = performance.now();
    scene.updateMatrixWorld(true);
    const near = this._jobs(scene, exclude, defer ? 'near' : 'all'), far = defer ? this._jobs(scene, exclude, 'far') : [];
    for (const j of near) j();
    this.H = this._run(this._compact(this.cols)); this.count = this.cols.size; this.cols = null;
    this.ms = Math.round(performance.now() - t0);
    if (!far.length) { this._done(); return this; }
    // suite en arrière-plan (la liste est figée maintenant : le masquage par distance ne la change plus)
    this.cols = null; const cols = new Map(); let k = 0, gen = null;
    let budget = 8;
    const slice = () => {
      if (this.ready) return;
      const t = performance.now(); const prev = this.cols; this.cols = cols;
      try {
        while (k < far.length && performance.now() - t < budget) far[k++]();
        if (k >= far.length) { if (!gen) gen = this._compact(cols); while (performance.now() - t < budget) { const r = gen.next(); if (r.done) { this.H2 = r.value; this.count += cols.size; cols.clear(); this.cols = null; this.msFar = Math.round(performance.now() - t0); console.log(`Collision géométrique (mondes rallumés, en tâche de fond) : ${this.count} colonnes au total, prête à ${this.msFar} ms`); this._done(); return; } } }
      } finally { if (this.cols === cols) this.cols = prev; }
      setTimeout(slice, 0);
    };
    setTimeout(slice, 0);
    this.finish = () => { budget = Infinity; slice(); return this; }; // tests / chargement forcé : tout de suite
    return this;
  }
  _done() { this.ready = true; for (const f of this._wait.splice(0)) f(this); }
  whenReady() { return this.ready ? Promise.resolve(this) : new Promise(r => this._wait.push(r)); }
  _run(gen) { for (;;) { const r = gen.next(); if (r.done) return r.value; } }

  // Ajoute après coup un objet statique (socles des gardiens…) : colonnes supplémentaires dans une Map modifiable,
  // interrogée en plus des tables compactes. Utilisable par tous les modules : VOX.addObject(obj).
  addObject(obj, exclude = new Set()) {
    if (!obj) return this;
    obj.updateMatrixWorld(true);
    const prev = this.cols; this.cols = null; if (!this.extra) this.extra = new Map();
    try { for (const j of this._jobs(obj, exclude, 'all')) j(); } finally { this.cols = prev; }
    return this;
  }

  // Liste des travaux (un par modèle / groupe d'instances) pour la zone demandée : 'near', 'far' ou 'all'.
  _jobs(root, exclude, zone) {
    const jobs = [], inZone = (x, z) => zone === 'all' || (NEAR(x, z) === (zone === 'near'));
    const size = new THREE.Vector3(), mm = new THREE.Matrix4();
    const skip = (o) => { for (let p = o; p; p = p.parent) if (exclude.has(p) || p.userData.noCollide || p.userData.passable || p.visible === false) return true; return false; };
    root.traverse(o => {
      if (!o.isMesh || o.isPoints || o.isLine || o.isSprite) return;
      if (skip(o)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (mats.every(mt => !mt || (mt.transparent && mt.opacity < 0.2) || mt.blending === THREE.AdditiveBlending || mt.wireframe)) return;
      const geo = o.geometry; if (!geo?.attributes?.position) return;
      if (!geo.boundingBox) geo.computeBoundingBox();
      geo.boundingBox.getSize(size);
      if (Math.max(size.x, size.y, size.z) > 1500) return; // ciel, dômes géants
      if (o.isInstancedMesh) {
        // herbes, fleurs (userData.passable), cailloux < 0,4 m : traversables. Le reste (caisses, tonneaux, bornes, poteaux…) est solide,
        // même petit : la taille est jugée PAR INSTANCE (échelle comprise), plus sur la géométrie de base.
        if (size.y < 0.12) return; // décalcomanies, flaques, traverses plates
        const list = [];
        for (let i = 0; i < o.count; i++) {
          if (o.userData.movingInst?.has(i)) continue; // instance animée (voir main.js)
          o.getMatrixAt(i, mm); mm.premultiply(o.matrixWorld); const e = mm.elements;
          if (!reachable(e[12], e[14]) || !inZone(e[12], e[14])) continue;
          if (Math.abs(mm.determinant()) < 1e-9) continue; // instance masquée (échelle nulle)
          if (size.y * Math.hypot(e[4], e[5], e[6]) < 0.4) continue; // caillou / touffe basse
          list.push(mm.clone());
        }
        if (list.length) jobs.push(() => this._inst(o, geo, list));
      } else {
        if (!geo.boundingSphere) geo.computeBoundingSphere();
        const bc = geo.boundingSphere.center.clone().applyMatrix4(o.matrixWorld), big = geo.boundingSphere.radius >= 200;
        if (!reachable(bc.x, bc.z) && !big) return;
        if (zone !== 'all' && (big ? zone !== 'near' : !inZone(bc.x, bc.z))) return; // très grands modèles : traités en une fois, tout de suite
        const mw = o.matrixWorld.clone();
        jobs.push(() => this._mesh(geo, mw));
      }
    });
    return jobs;
  }

  _inst(o, geo, list) {
    const size = geo.boundingBox.getSize(new THREE.Vector3()), bmin = Math.min(0, geo.boundingBox.min.y);
    const few = o.count <= 40; // objets rares (arbres du Moyeu…) : géométrie complète, couronne comprise
    const fill = !!o.userData.solidFill;
    let smax = 1e-3;
    for (const m of list) { const e = m.elements; smax = Math.max(smax, Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])); }
    // pas LOCAL divisé par l'échelle des instances (sinon une instance agrandie x6 n'est échantillonnée que tous les 1,5 m) ; quantifié : un cache par géométrie
    const loc = (t) => Math.max(0.03, Math.floor(t / Math.min(smax, 12) / 0.03) * 0.03);
    const smp = (few || fill) ? VoxelCollision.samplesFull(geo, loc(fill ? 0.45 : 0.38)) : VoxelCollision.samples(geo, loc(0.38), bmin + 3.2);
    if (!smp.length) return;
    for (const m of list) {
      const e = m.elements, sy = Math.hypot(e[4], e[5], e[6]);
      // nombreux : tronc/base seulement ; volumes pleins remplis jusqu'au sol (géométrie centrée : le bas est sous l'origine)
      this._addSamples(smp, m, (few || fill) ? Infinity : e[13] + (bmin + 3.2) * Math.cbrt(Math.abs(m.determinant())), fill ? e[13] + bmin * sy - 2 : null);
    }
    this.meshes++;
  }

  _mesh(geo, mw) {
    const e = mw.elements, sx = Math.cbrt(Math.abs(mw.determinant())) || 1;
    const A = VoxelCollision.area(geo) * sx * sx;
    // pas adaptatif pour les très gros objets (vague), mais jamais plus de 0,28 m sous 4 m de haut (poteaux, rambardes, murs fins)
    const sp = Math.max(0.22, Math.sqrt(A / 500000)) / sx, fine = 0.28 / sx;
    if (sp > fine) {
      const W = (v) => [e[0] * v.x + e[4] * v.y + e[8] * v.z + e[12], e[1] * v.x + e[5] * v.y + e[9] * v.z + e[13], e[2] * v.x + e[6] * v.y + e[10] * v.z + e[14]];
      const low = (a, b, c) => { if (!this.groundY) return true; const A = W(a), B = W(b), C = W(c); return Math.min(A[1], B[1], C[1]) - Math.min(this.groundY(A[0], A[2]), this.groundY(B[0], B[2]), this.groundY(C[0], C[2])) < 4; }; // triangles proches du sol seulement
      VoxelCollision.walk(geo, fine, (X, Y, Z) => this._add(e[0] * X + e[4] * Y + e[8] * Z + e[12], e[1] * X + e[5] * Y + e[9] * Z + e[13], e[2] * X + e[6] * Y + e[10] * Z + e[14]), low);
    }
    VoxelCollision.walk(geo, sp, (X, Y, Z) => this._add(e[0] * X + e[4] * Y + e[8] * Z + e[12], e[1] * X + e[5] * Y + e[9] * Z + e[13], e[2] * X + e[6] * Y + e[10] * Z + e[14]));
    this.meshes++;
  }

  // Map de tableaux -> table de hachage compacte (typed arrays) : ~10x moins de mémoire. Générateur (découpable en tranches).
  *_compact(cols) {
    const n = cols.size; let cap = 1; while (cap < n * 1.6) cap <<= 1;
    const keys = new Int32Array(cap).fill(-1) /* clé < 2^31 */, start = new Int32Array(cap), cnt = new Uint8Array(cap);
    // colonnes à plus de 12 intervalles (tours à fenêtres, échafaudages) : on trie et on fusionne les plus petits écarts
    // (avant : tronquées dans l'ordre d'insertion -> le bas d'une tour pouvait disparaître et devenir traversable)
    let total = 0, c = 0;
    for (const [k, iv] of cols) { if (iv.length > 24) cols.set(k, VoxelCollision.tidy(iv, 12)); total += Math.min(24, iv.length); if (++c % 50000 === 0) yield; }
    const data = new Float32Array(total); let off = 0; const mask = cap - 1;
    for (const [k, iv] of cols) {
      let h = this._hash(k) & mask; while (keys[h] !== -1) h = (h + 1) & mask;
      const m = Math.min(24, iv.length); keys[h] = k; start[h] = off; cnt[h] = m;
      for (let i = 0; i < m; i++) data[off++] = iv[i];
      if (++c % 50000 === 0) yield;
    }
    return { keys, start, cnt, data, mask };
  }
  static tidy(iv, maxN) {
    const P = []; for (let i = 0; i < iv.length; i += 2) P.push([iv[i], iv[i + 1]]);
    P.sort((a, b) => a[0] - b[0]);
    const out = [P[0]]; for (let i = 1; i < P.length; i++) { const l = out[out.length - 1]; if (P[i][0] <= l[1] + MERGE) l[1] = Math.max(l[1], P[i][1]); else out.push(P[i]); }
    while (out.length > maxN) { let bi = 0, bg = Infinity; for (let i = 0; i + 1 < out.length; i++) { const g = out[i + 1][0] - out[i][1]; if (g < bg) { bg = g; bi = i; } } out[bi][1] = Math.max(out[bi][1], out[bi + 1][1]); out.splice(bi + 1, 1); }
    const r = []; for (const [a, b] of out) r.push(a, b); return r;
  }
  _hash(k) { const a = Math.floor(k / KEYS), b = k - a * KEYS; return (Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) >>> 0; }
  _get(H, k) {
    let h = this._hash(k) & H.mask;
    while (H.keys[h] !== -1) { if (H.keys[h] === k) return h; h = (h + 1) & H.mask; }
    return -1;
  }
  // Un volume solide recoupe-t-il la tranche [y0, y1] dans un disque de rayon r autour de (x, z) ?
  solid(x, z, y0, y1, r) {
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL), j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
    const r2 = (r + CELL * 0.71) ** 2;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const cx = (i + 0.5) * CELL - x, cz = (j + 0.5) * CELL - z; if (cx * cx + cz * cz > r2) continue;
      const kk = key(i, j);
      if (this.extra) { const iv = this.extra.get(kk); if (iv) for (let q = 0; q < iv.length; q += 2) if (iv[q + 1] > y0 && iv[q] < y1) return true; }
      for (let t = 0; t < 2; t++) {
        const H = t ? this.H2 : this.H; if (!H) continue;
        const h = this._get(H, kk); if (h < 0) continue;
        const D = H.data, s0 = H.start[h], e0 = s0 + H.cnt[h];
        for (let q = s0; q < e0; q += 2) if (D[q + 1] > y0 && D[q] < y1) return true;
      }
    }
    return false;
  }

  // Raccourci pour les créatures / PNJ : un corps de rayon r dont les pieds sont à `feet` heurte-t-il le décor ?
  // (même tranche que le joueur : on monte les marches < 0,62 m, on bute sur le reste)
  blockedAt(x, z, feet, r = 0.34, step = 0.62, body = 1.75) { return this.solid(x, z, feet + step, feet + body, r); }

  // Plus haute surface sous (feet + step) dans un petit disque (pour se tenir debout sur les objets)
  floor(x, z, feet, step, r = 0.2) {
    let best = -Infinity; const lim = feet + step;
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL), j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const kk = key(i, j);
      if (this.extra) { const iv = this.extra.get(kk); if (iv) for (let q = 0; q < iv.length; q += 2) { const top = iv[q + 1]; if (top <= lim && top > best) best = top; } }
      for (let t = 0; t < 2; t++) {
        const H = t ? this.H2 : this.H; if (!H) continue;
        const h = this._get(H, kk); if (h < 0) continue;
        const D = H.data, s0 = H.start[h], e0 = s0 + H.cnt[h];
        for (let q = s0; q < e0; q += 2) { const top = D[q + 1]; if (top <= lim && top > best) best = top; }
      }
    }
    return best;
  }
}

export const VOX = new VoxelCollision();
