import * as THREE from 'three';

import { sectorIndex } from './biomes.js';
import { CELL, key, slot, ColumnBuilder, compact, gridHeight } from './voxcore.js';

// Collision « géométrie réelle » : on échantillonne la surface de TOUS les modèles statiques affichés
// et on range, par colonne de 30 cm, les intervalles de hauteur occupés. Ce que tu vois est solide,
// sans aucun collider posé à la main. Le joueur, la caméra et les créatures interrogent ces colonnes.
//
// La voxélisation (plusieurs secondes de calcul) tourne dans un Web Worker (voxworker.js) : plus de gel au chargement
// ni d'à-coups en jeu. Elle avance par zones, la plus proche du point de départ d'abord :
//   zone 0 = Moyeu et ses abords (r < 245 m) — exigée avant de lancer la partie (VOX.whenLevel(1)) ;
//   zone 1 = Western et Gelure (mondes d'origine) + très grands modèles ; zone 2 = les 6 mondes rallumés.
// Tout est accessible à pied : seul le bord de la carte est hors jeu.
const reachable = (x, z) => Math.hypot(x, z) < 1400;
const zoneOf = (x, z) => (Math.hypot(x, z) < 245 ? 0 : [4, 5].includes(sectorIndex(x, z)) ? 1 : 2);
export const VOX_ZONES = 3;

export class VoxelCollision {
  constructor() { this.tables = []; this.extra = null; this.count = 0; this.points = 0; this.meshes = 0; this.ready = false; this.level = 0; this._wait = []; this.groundY = null; this.terrainGrid = null; }
  get H() { return this.tables[0] || null; } // compat outils de test

  // Prépare les travaux (thread principal, rapide) puis les confie au worker. `exclude` : Set d'objets (et descendants) à ignorer.
  build(scene, exclude) {
    const t0 = performance.now();
    scene.updateMatrixWorld(true);
    const { geos, zones } = this._collect(scene, exclude, (x, z, big) => (big ? 1 : zoneOf(x, z)), VOX_ZONES);
    this.msCollect = Math.round(performance.now() - t0);
    const onTable = (zi, H, meshes, points) => {
      this.tables.push(H); this.count += H.size; this.meshes += meshes; this.points += points; this.level = zi + 1;
      this.msZone = this.msZone || []; this.msZone[zi] = Math.round(performance.now() - t0);
      if (this.level >= VOX_ZONES) this._done();
      this._notify();
    };
    let worker = null;
    try { worker = new Worker(new URL('./voxworker.js', import.meta.url), { type: 'module' }); } catch (e) { console.warn('VOX : worker indisponible, calcul sur le thread principal', e); }
    if (worker) {
      worker.onmessage = (ev) => { const m = ev.data; if (m.done) { worker.terminate(); return; } onTable(m.zone, m.H, m.meshes, m.points); };
      worker.onerror = (e) => { console.warn('VOX : échec du worker, calcul sur le thread principal', e.message); worker.terminate(); worker = null; this._fallback(geos, zones.slice(this.level), onTable, this.level); };
      // tout est copié (pas transféré) : le rendu a toujours besoin des géométries, et le secours sans worker des matrices
      worker.postMessage({ geos: geos.map(G => ({ P: G.P, I: G.I, bminY: G.bminY })), zones, terrain: this.terrainGrid });
    } else this._fallback(geos, zones, onTable, 0);
    return this;
  }
  // secours sans worker : zone 0 tout de suite, le reste par tranches de quelques ms entre les images
  _fallback(geos, zones, onTable, z0) {
    const gY = this.terrainGrid ? (x, z) => gridHeight(this.terrainGrid, x, z) : this.groundY;
    let zi = 0, k = 0, B = new ColumnBuilder(gY);
    const step = (budget) => {
      const t = performance.now();
      while (zi < zones.length) {
        const jobs = zones[zi];
        while (k < jobs.length && performance.now() - t < budget) { const j = jobs[k++], G = geos[j.g]; if (j.k === 'm') B.mesh(G, j.m); else B.inst(G, j.m, j.few, j.fill); }
        if (k < jobs.length) break;
        onTable(z0 + zi, compact(B.cols), B.meshes, B.points); B = new ColumnBuilder(gY); zi++; k = 0;
        if (performance.now() - t >= budget) break;
      }
      if (zi < zones.length) setTimeout(() => step(6), 0);
    };
    if (z0 === 0 && zones.length) { const first = zones[0]; for (const j of first) { const G = geos[j.g]; if (j.k === 'm') B.mesh(G, j.m); else B.inst(G, j.m, j.few, j.fill); } onTable(0, compact(B.cols), B.meshes, B.points); B = new ColumnBuilder(gY); zi = 1; }
    step(6);
  }
  _done() { this.ready = true; this.ms = this.msZone?.[VOX_ZONES - 1]; console.log(`Collision géométrique : ${this.meshes} modèles, ${this.count} colonnes, ${this.points} points ; zones prêtes à ${this.msZone.join(' / ')} ms (worker, préparation ${this.msCollect} ms)`); }
  _notify() { for (let i = this._wait.length - 1; i >= 0; i--) if (this.level >= this._wait[i][0]) { this._wait[i][1](this); this._wait.splice(i, 1); } }
  whenReady() { return this.whenLevel(VOX_ZONES); }
  // promesse résolue quand les n premières zones sont prêtes (1 = le Moyeu : on peut lancer la partie)
  whenLevel(n) { return this.level >= n ? Promise.resolve(this) : new Promise(r => this._wait.push([n, r])); }

  // Ajoute après coup un objet statique (socles des gardiens…) : colonnes supplémentaires dans une Map modifiable,
  // interrogée en plus des tables compactes. Utilisable par tous les modules : VOX.addObject(obj).
  addObject(obj, exclude = new Set()) {
    if (!obj) return this;
    obj.updateMatrixWorld(true);
    const B = this._extraB || (this._extraB = new ColumnBuilder(this.groundY));
    const { geos, zones } = this._collect(obj, exclude, () => 0, 1);
    for (const j of zones[0]) { const G = geos[j.g]; if (j.k === 'm') B.mesh(G, j.m); else B.inst(G, j.m, j.few, j.fill); }
    this.extra = B.cols;
    return this;
  }

  // Liste des travaux, répartis par zone : un par modèle, un par groupe d'instances et par zone.
  // Géométries dédoublonnées : { P (positions xyz), I (index ou null), bminY }.
  _collect(root, exclude, zoneFn, nZones) {
    const zones = Array.from({ length: nZones }, () => []), geos = [], gid = new Map();
    const own = (a) => (a.byteOffset === 0 && a.byteLength === a.buffer.byteLength ? a : a.slice()); // une vue sur un grand tampon le copierait en entier
    const geoId = (geo) => {
      let id = gid.get(geo); if (id !== undefined) return id;
      const pa = geo.attributes.position; let P;
      if (!pa.isInterleavedBufferAttribute && pa.itemSize === 3 && pa.array instanceof Float32Array && !pa.normalized) P = own(pa.array);
      else { P = new Float32Array(pa.count * 3); for (let i = 0; i < pa.count; i++) { P[i * 3] = pa.getX(i); P[i * 3 + 1] = pa.getY(i); P[i * 3 + 2] = pa.getZ(i); } }
      const I = geo.index ? own(geo.index.array) : null;
      id = geos.length; gid.set(geo, id); geos.push({ P, I, bminY: geo.boundingBox.min.y }); return id;
    };
    const size = new THREE.Vector3(), mm = new THREE.Matrix4(), sph = new THREE.Sphere();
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
        const per = zones.map(() => []);
        for (let i = 0; i < o.count; i++) {
          if (o.userData.movingInst?.has(i)) continue; // instance animée (voir main.js)
          o.getMatrixAt(i, mm); mm.premultiply(o.matrixWorld); const e = mm.elements;
          if (!reachable(e[12], e[14])) continue;
          if (Math.abs(mm.determinant()) < 1e-9) continue; // instance masquée (échelle nulle)
          if (size.y * Math.hypot(e[4], e[5], e[6]) < 0.4) continue; // caillou / touffe basse
          const z = zoneFn(e[12], e[14], false); if (z < 0) continue;
          per[z].push(...e);
        }
        per.forEach((l, z) => { if (l.length) zones[z].push({ k: 'i', g: geoId(geo), m: new Float64Array(l), few: o.count <= 40 /* objets rares (arbres du Moyeu…) : géométrie complète, couronne comprise */, fill: !!o.userData.solidFill }); });
      } else {
        if (!geo.boundingSphere) geo.computeBoundingSphere();
        sph.copy(geo.boundingSphere).applyMatrix4(o.matrixWorld); const big = geo.boundingSphere.radius >= 200;
        if (!reachable(sph.center.x, sph.center.z) && !big) return;
        const z = zoneFn(sph.center.x, sph.center.z, big); if (z < 0) return;
        zones[z].push({ k: 'm', g: geoId(geo), m: new Float64Array(o.matrixWorld.elements) });
      }
    });
    return { geos, zones };
  }

  // Un volume solide recoupe-t-il la tranche [y0, y1] dans un disque de rayon r autour de (x, z) ?
  solid(x, z, y0, y1, r) {
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL), j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
    const r2 = (r + CELL * 0.71) ** 2, T = this.tables, X = this.extra;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const cx = (i + 0.5) * CELL - x, cz = (j + 0.5) * CELL - z; if (cx * cx + cz * cz > r2) continue;
      const kk = key(i, j);
      if (X) { const iv = X.get(kk); if (iv) for (let q = 0; q < iv.length; q += 2) if (iv[q + 1] > y0 && iv[q] < y1) return true; }
      for (let t = 0; t < T.length; t++) {
        const H = T[t], h = slot(H, kk); if (h < 0) continue;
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
    let best = -Infinity; const lim = feet + step, T = this.tables, X = this.extra;
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL), j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const kk = key(i, j);
      if (X) { const iv = X.get(kk); if (iv) for (let q = 0; q < iv.length; q += 2) { const top = iv[q + 1]; if (top <= lim && top > best) best = top; } }
      for (let t = 0; t < T.length; t++) {
        const H = T[t], h = slot(H, kk); if (h < 0) continue;
        const D = H.data, s0 = H.start[h], e0 = s0 + H.cnt[h];
        for (let q = s0; q < e0; q += 2) { const top = D[q + 1]; if (top <= lim && top > best) best = top; }
      }
    }
    return best;
  }
}

export const VOX = new VoxelCollision();
