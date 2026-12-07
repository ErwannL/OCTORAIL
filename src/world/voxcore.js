// Cœur de la collision « géométrie réelle », SANS three.js : partagé par le thread principal (requêtes, ajouts
// ponctuels) et par le worker (src/world/voxworker.js) qui voxélise tout le décor sans bloquer l'image.
// On échantillonne la surface des modèles et on range, par colonne de 30 cm, les intervalles de hauteur occupés.
export const CELL = 0.3, MERGE = 0.32;
export const KEYS = 40000;
export const key = (ix, iz) => (ix + 20000) * KEYS + (iz + 20000);
export const hash = (k) => { const a = Math.floor(k / KEYS), b = k - a * KEYS; return (Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) >>> 0; };

// Hauteur du terrain affiché (même calcul que Terrain.heightAt, à partir de sa grille)
export function gridHeight(G, x, z) {
  const fx0 = (x + G.half) / G.st, fz0 = (z + G.half) / G.st;
  const ix = Math.max(0, Math.min(G.n - 1, Math.floor(fx0))), iz = Math.max(0, Math.min(G.n - 1, Math.floor(fz0)));
  const fx = Math.min(1, Math.max(0, fx0 - ix)), fz = Math.min(1, Math.max(0, fz0 - iz)), g1 = G.n + 1, H = G.h;
  const ha = H[iz * g1 + ix], hb = H[(iz + 1) * g1 + ix], hc = H[(iz + 1) * g1 + ix + 1], hd = H[iz * g1 + ix + 1];
  return fx + fz <= 1 ? ha + (hd - ha) * fx + (hb - ha) * fz : hc + (hb - hc) * (1 - fx) + (hd - hc) * (1 - fz);
}

// Parcourt les triangles (P : positions xyz à plat, I : index ou null) et appelle emit(x,y,z) (espace local) sur une grille de pas `spacing`.
// Balayage par rangées parallèles au plus long côté : nb de points ~ aire / pas² (pas de surcoût sur les triangles effilés).
export function walk(P, I, spacing, emit, triOk = null) {
  const n = I ? I.length : P.length / 3;
  for (let t = 0; t + 2 < n; t += 3) {
    const i0 = (I ? I[t] : t) * 3, i1 = (I ? I[t + 1] : t + 1) * 3, i2 = (I ? I[t + 2] : t + 2) * 3;
    const ax = P[i0], ay = P[i0 + 1], az = P[i0 + 2], bx = P[i1], by = P[i1 + 1], bz = P[i1 + 2], cx = P[i2], cy = P[i2 + 1], cz = P[i2 + 2];
    if (triOk && !triOk(ax, ay, az, bx, by, bz, cx, cy, cz)) continue;
    const ab = Math.hypot(bx - ax, by - ay, bz - az), bc = Math.hypot(cx - bx, cy - by, cz - bz), ca = Math.hypot(ax - cx, ay - cy, az - cz);
    let Ax = ax, Ay = ay, Az = az, Bx = bx, By = by, Bz = bz, Cx = cx, Cy = cy, Cz = cz;
    if (ab >= bc && ab >= ca) { Ax = cx; Ay = cy; Az = cz; Bx = ax; By = ay; Bz = az; Cx = bx; Cy = by; Cz = bz; }
    else if (ca >= ab && ca >= bc) { Ax = bx; Ay = by; Az = bz; Bx = cx; By = cy; Bz = cz; Cx = ax; Cy = ay; Cz = az; }
    const base = Math.hypot(Cx - Bx, Cy - By, Cz - Bz); if (base < 1e-6) continue;
    const ux = Bx - Ax, uy = By - Ay, uz = Bz - Az, vx = Cx - Ax, vy = Cy - Ay, vz = Cz - Az;
    const cr = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx), h = cr / base;
    const nr = Math.min(2000, Math.max(1, Math.ceil(h / spacing)));
    for (let r = 0; r <= nr; r++) {
      const s = r / nr, nc = Math.min(4000, Math.max(1, Math.ceil(base * s / spacing)));
      const p0x = Ax + ux * s, p0y = Ay + uy * s, p0z = Az + uz * s, p1x = Ax + vx * s, p1y = Ay + vy * s, p1z = Az + vz * s;
      for (let q = 0; q <= nc; q++) { const u = q / nc; emit(p0x + (p1x - p0x) * u, p0y + (p1y - p0y) * u, p0z + (p1z - p0z) * u); }
    }
  }
}
export function area(P, I) {
  const n = I ? I.length : P.length / 3; let A = 0;
  for (let t = 0; t + 2 < n; t += 3) {
    const i0 = (I ? I[t] : t) * 3, i1 = (I ? I[t + 1] : t + 1) * 3, i2 = (I ? I[t + 2] : t + 2) * 3;
    const ux = P[i1] - P[i0], uy = P[i1 + 1] - P[i0 + 1], uz = P[i1 + 2] - P[i0 + 2], vx = P[i2] - P[i0], vy = P[i2 + 1] - P[i0 + 1], vz = P[i2 + 2] - P[i0 + 2];
    A += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }
  return A;
}

// Construit les colonnes (Map clé -> [y0, y1, y0, y1, …]) à partir de travaux « modèle » et « groupe d'instances ».
// G = { P, I, bminY, cache? } : géométrie (positions locales, index), bas de la boîte englobante.
export class ColumnBuilder {
  constructor(groundY = null) { this.cols = new Map(); this.points = 0; this.meshes = 0; this.groundY = groundY; }
  add(x, y, z) {
    const k = key(Math.floor(x / CELL), Math.floor(z / CELL)), iv = this.cols.get(k);
    this.points++;
    if (!iv) { this.cols.set(k, [y, y]); return; }
    for (let i = 0; i < iv.length; i += 2) if (y >= iv[i] - MERGE && y <= iv[i + 1] + MERGE) { if (y < iv[i]) iv[i] = y; if (y > iv[i + 1]) iv[i + 1] = y; return; }
    iv.push(y, y);
  }
  // intervalle plein [y0, y1] dans la colonne de (x, z)
  addSpan(x, y0, y1, z) {
    const k = key(Math.floor(x / CELL), Math.floor(z / CELL)), iv = this.cols.get(k);
    if (!iv) { this.cols.set(k, [y0, y1]); return; }
    for (let i = 0; i < iv.length; i += 2) if (y1 >= iv[i] - MERGE && y0 <= iv[i + 1] + MERGE) { iv[i] = Math.min(iv[i], y0); iv[i + 1] = Math.max(iv[i + 1], y1); return; }
    iv.push(y0, y1);
  }
  // échantillons locaux mis en cache par géométrie (pas LOCAL : divisé par l'échelle des instances)
  static samples(G, spacing, yMax = Infinity) {
    const c = G.cache || (G.cache = new Map()), k = (yMax === Infinity ? 'f' : 'p') + spacing.toFixed(4) + '/' + (yMax === Infinity ? '' : yMax.toFixed(2));
    if (c.has(k)) return c.get(k);
    G.area ??= area(G.P, G.I);
    const sc = Math.max(spacing, Math.sqrt(G.area / (yMax === Infinity ? 300000 : 120000)));
    const out = []; walk(G.P, G.I, sc, (x, y, z) => { if (y < yMax) out.push(x, y, z); });
    const arr = new Float32Array(out); c.set(k, arr); return arr;
  }
  addSamples(smp, e, capY = Infinity, fillFrom = null) {
    for (let i = 0; i < smp.length; i += 3) {
      const X = smp[i], Y = smp[i + 1], Z = smp[i + 2];
      const y = e[1] * X + e[5] * Y + e[9] * Z + e[13];
      if (y > capY) continue;
      const x = e[0] * X + e[4] * Y + e[8] * Z + e[12], z = e[2] * X + e[6] * Y + e[10] * Z + e[14];
      if (fillFrom !== null) this.addSpan(x, Math.min(fillFrom, y), y, z); // (géométrie centrée : le bas du volume est sous l'origine)
      else this.add(x, y, z);
    }
  }
  // un modèle statique (matrice monde e, 16 nombres)
  mesh(G, e) {
    const sx = Math.cbrt(Math.abs(det(e))) || 1;
    G.area ??= area(G.P, G.I);
    const A = G.area * sx * sx;
    // pas adaptatif pour les très gros objets (vague), mais jamais plus de 0,28 m sous 4 m de haut (poteaux, rambardes, murs fins)
    const sp = Math.max(0.22, Math.sqrt(A / 500000)) / sx, fine = 0.28 / sx;
    const emit = (X, Y, Z) => this.add(e[0] * X + e[4] * Y + e[8] * Z + e[12], e[1] * X + e[5] * Y + e[9] * Z + e[13], e[2] * X + e[6] * Y + e[10] * Z + e[14]);
    if (sp > fine) {
      const gY = this.groundY, wy = (X, Y, Z) => e[1] * X + e[5] * Y + e[9] * Z + e[13], wx = (X, Y, Z) => e[0] * X + e[4] * Y + e[8] * Z + e[12], wz = (X, Y, Z) => e[2] * X + e[6] * Y + e[10] * Z + e[14];
      const low = !gY ? null : (ax, ay, az, bx, by, bz, cx, cy, cz) => Math.min(wy(ax, ay, az), wy(bx, by, bz), wy(cx, cy, cz)) - Math.min(gY(wx(ax, ay, az), wz(ax, ay, az)), gY(wx(bx, by, bz), wz(bx, by, bz)), gY(wx(cx, cy, cz), wz(cx, cy, cz))) < 4; // triangles proches du sol seulement
      walk(G.P, G.I, fine, emit, low);
    }
    walk(G.P, G.I, sp, emit);
    this.meshes++;
  }
  // un groupe d'instances : M = Float32Array (16 × n matrices monde), few = peu d'instances (géométrie complète), fill = volume plein
  inst(G, M, few, fill) {
    const bmin = Math.min(0, G.bminY), n = M.length / 16;
    let smax = 1e-3;
    for (let j = 0; j < n; j++) { const o = j * 16; smax = Math.max(smax, Math.hypot(M[o], M[o + 1], M[o + 2]), Math.hypot(M[o + 4], M[o + 5], M[o + 6]), Math.hypot(M[o + 8], M[o + 9], M[o + 10])); }
    // pas LOCAL divisé par l'échelle des instances (sinon une instance agrandie x6 n'est échantillonnée que tous les 1,5 m) ; quantifié : un cache par géométrie
    const loc = (t) => Math.max(0.03, Math.floor(t / Math.min(smax, 12) / 0.03) * 0.03);
    const smp = (few || fill) ? ColumnBuilder.samples(G, loc(fill ? 0.45 : 0.38)) : ColumnBuilder.samples(G, loc(0.38), bmin + 3.2);
    if (!smp.length) return;
    for (let j = 0; j < n; j++) {
      const e = M.subarray(j * 16, j * 16 + 16), sy = Math.hypot(e[4], e[5], e[6]);
      // nombreux : tronc/base seulement ; volumes pleins remplis jusqu'au sol
      this.addSamples(smp, e, (few || fill) ? Infinity : e[13] + (bmin + 3.2) * Math.cbrt(Math.abs(det(e))), fill ? e[13] + bmin * sy - 2 : null);
    }
    this.meshes++;
  }
}
export function det(te) {
  const n11 = te[0], n12 = te[4], n13 = te[8], n14 = te[12], n21 = te[1], n22 = te[5], n23 = te[9], n24 = te[13], n31 = te[2], n32 = te[6], n33 = te[10], n34 = te[14], n41 = te[3], n42 = te[7], n43 = te[11], n44 = te[15];
  return n41 * (+n14 * n23 * n32 - n13 * n24 * n32 - n14 * n22 * n33 + n12 * n24 * n33 + n13 * n22 * n34 - n12 * n23 * n34)
    + n42 * (+n11 * n23 * n34 - n11 * n24 * n33 + n14 * n21 * n33 - n13 * n21 * n34 + n13 * n24 * n31 - n14 * n23 * n31)
    + n43 * (+n11 * n24 * n32 - n11 * n22 * n34 - n14 * n21 * n32 + n12 * n21 * n34 + n14 * n22 * n31 - n12 * n24 * n31)
    + n44 * (-n13 * n22 * n31 - n11 * n23 * n32 + n11 * n22 * n33 + n13 * n21 * n32 - n12 * n21 * n33 + n12 * n23 * n31);
}

// colonnes à plus de 12 intervalles (tours à fenêtres, échafaudages) : on trie et on fusionne les plus petits écarts
export function tidy(iv, maxN) {
  const P = []; for (let i = 0; i < iv.length; i += 2) P.push([iv[i], iv[i + 1]]);
  P.sort((a, b) => a[0] - b[0]);
  const out = [P[0]]; for (let i = 1; i < P.length; i++) { const l = out[out.length - 1]; if (P[i][0] <= l[1] + MERGE) l[1] = Math.max(l[1], P[i][1]); else out.push(P[i]); }
  while (out.length > maxN) { let bi = 0, bg = Infinity; for (let i = 0; i + 1 < out.length; i++) { const g = out[i + 1][0] - out[i][1]; if (g < bg) { bg = g; bi = i; } } out[bi][1] = Math.max(out[bi][1], out[bi + 1][1]); out.splice(bi + 1, 1); }
  const r = []; for (const [a, b] of out) r.push(a, b); return r;
}

// Map de tableaux -> table de hachage compacte (typed arrays, transférables) : ~10x moins de mémoire.
export function compact(cols) {
  const n = cols.size; let cap = 1; while (cap < n * 1.6) cap <<= 1;
  const keys = new Int32Array(cap).fill(-1) /* clé < 2^31 */, start = new Int32Array(cap), cnt = new Uint8Array(cap);
  let total = 0;
  for (const [k, iv] of cols) { if (iv.length > 24) cols.set(k, tidy(iv, 12)); total += Math.min(24, cols.get(k).length); }
  const data = new Float32Array(total); let off = 0; const mask = cap - 1;
  for (const [k, iv] of cols) {
    let h = hash(k) & mask; while (keys[h] !== -1) h = (h + 1) & mask;
    const m = Math.min(24, iv.length); keys[h] = k; start[h] = off; cnt[h] = m;
    for (let i = 0; i < m; i++) data[off++] = iv[i];
  }
  return { keys, start, cnt, data, mask, size: n };
}
export function slot(H, k) {
  let h = hash(k) & H.mask;
  while (H.keys[h] !== -1) { if (H.keys[h] === k) return h; h = (h + 1) & H.mask; }
  return -1;
}
