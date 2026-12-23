import * as THREE from 'three';

// Optimisation du monde statique : découpe les InstancedMesh géants en chunks spatiaux
// (frustum culling efficace, ombres limitées au voisinage) et masque par distance
// tout ce que le brouillard cache déjà. Le masquage passe par les calques (layers) pour ne pas
// interférer avec les `visible` gérés par le jeu.
const SHOW = 1, HIDE = 2;
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion();

// distance max d'affichage selon la taille de l'objet (m) : les petits objets disparaissent plus tôt
export function rangeFor(r, D) {
  const cap = r < 1.2 ? 120 : r < 2.5 ? 240 : r < 5 ? 420 : r < 12 ? 700 : 1e9;
  return Math.min(D, cap);
}

export class WorldCuller {
  constructor(scene) { this.scene = scene; this.items = []; this.tick = 0; this.mul = 1; }

  // 1) découpe les InstancedMesh volumineux
  chunk(minCount = 24, only = null) {
    const list = [], made = [];
    if (only) list.push(...only.filter(o => o.count >= minCount && o.parent));
    else this.scene.traverse(o => { if (o.isInstancedMesh && o.count >= minCount && !o.userData.noChunk) list.push(o); });
    for (const im of list) {
      const geo = im.geometry; geo.computeBoundingSphere();
      const gr = geo.boundingSphere.radius;
      // taille typique (échelle max)
      let smax = 0; const n = im.count;
      for (let i = 0; i < n; i++) { im.getMatrixAt(i, _m); _m.decompose(_p, _q, _s); smax = Math.max(smax, _s.x, _s.y, _s.z); }
      const objR = gr * Math.min(smax, 3.5);
      const cell = objR < 1.5 ? 90 : objR < 6 ? 180 : 260;
      const buckets = new Map();
      for (let i = 0; i < n; i++) {
        im.getMatrixAt(i, _m); _p.setFromMatrixPosition(_m);
        const k = Math.floor(_p.x / cell) + ',' + Math.floor(_p.z / cell);
        let b = buckets.get(k); if (!b) buckets.set(k, b = []); b.push(i);
      }
      const parent = im.parent;
      const col = im.instanceColor ? new THREE.Color() : null;
      for (const idx of buckets.values()) {
        const c = new THREE.InstancedMesh(geo, im.material, idx.length);
        idx.forEach((src, j) => { im.getMatrixAt(src, _m); c.setMatrixAt(j, _m); if (col) { im.getColorAt(src, col); c.setColorAt(j, col); } }); // teintes par instance conservées (herbes, rochers…)
        c.castShadow = im.castShadow; c.receiveShadow = im.receiveShadow; c.renderOrder = im.renderOrder;
        c.instanceMatrix.needsUpdate = true; c.computeBoundingSphere();
        Object.assign(c.userData, im.userData); c.userData.noChunk = true; // garde passable / noCollide / solidFill… (sinon l'herbe découpée devenait « solide »)
        parent.add(c); made.push(c);
      }
      parent.remove(im); im.dispose?.();
    }
    return only ? made : this;
  }
  // découpe après coup d'instances jugées immobiles (celles des mondes rallumés, voir main.js) : leurs entrées sont remplacées
  rechunk(list) {
    const set = new Set(list); this.items = this.items.filter(it => !set.has(it.o));
    for (const c of this.chunk(24, list)) { const it = this._item(c); if (it) this.items.push(it); }
  }

  // 2) enregistre les objets pour le masquage par distance
  register() {
    this.scene.updateMatrixWorld(true);
    this.items.length = 0;
    this.scene.traverse(o => { if (o.userData.noCull) return; const it = this._item(o); if (it) this.items.push(it); });
    return this;
  }
  _item(o) {
    if (!o.isMesh && !o.isLine) return null;
    const g = o.geometry; if (!g) return null;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const bs = o.isInstancedMesh ? (o.boundingSphere || (o.computeBoundingSphere(), o.boundingSphere)) : g.boundingSphere;
    if (!bs || !isFinite(bs.radius)) return null;
    let r, unitR;
    if (o.isInstancedMesh) { // taille d'une instance
      if (!o.count) return null;
      unitR = g.boundingSphere.radius; o.getMatrixAt(0, _m); _m.decompose(_p, _q, _s); unitR *= Math.max(_s.x, _s.y, _s.z);
      r = bs.radius;
    } else { o.matrixWorld.decompose(_p, _q, _s); r = bs.radius * Math.max(_s.x, _s.y, _s.z); unitR = r; if (r > 450) return null; } // trop grand pour être masqué (voies fusionnées, ciel…)
    return { o, c: bs.center.clone(), r, unitR, wc: new THREE.Vector3(), tx: NaN, ty: NaN, tz: NaN, anim: false, pad: 0 };
  }
  // instances animées (créatures, îles flottantes, drones…) : leur sphère englobante est recalculée régulièrement (+ marge),
  // sinon elles disparaîtraient en sortant de leur sphère d'origine. Masquées par distance comme le reste.
  setAnimated(o, pad = 30) {
    let it = this.items.find(i => i.o === o);
    if (!it) { it = this._item(o); if (!it) return; this.items.push(it); }
    it.anim = true; it.pad = pad; this._resphere(it);
  }
  _resphere(it) { const o = it.o; o.computeBoundingSphere(); it.c.copy(o.boundingSphere.center); it.r = o.boundingSphere.radius + it.pad; o.boundingSphere.radius += it.pad; it.tx = NaN; }

  // D : distance de visibilité (brouillard) ; appelé chaque frame, traite un quart des objets à chaque fois
  // (chaque objet revu toutes les 4 images : coût lissé, aucun pic). Centre monde mis en cache : recalculé
  // seulement si l'objet s'est déplacé (presque tout le décor est immobile).
  update(cam, D, force = false) {
    const t = this.tick++, items = this.items, N = items.length;
    let a = 0, b = N; if (!force) { const k = t & 3; a = (N * k) >> 2; b = (N * (k + 1)) >> 2; }
    const cx = cam.x, cy = cam.y, cz = cam.z, mul = this.mul, resph = force || ((t >> 2) & 3) === 0;
    for (let i = a; i < b; i++) {
      const it = items[i], o = it.o, e = o.matrixWorld.elements;
      if (it.anim && resph) this._resphere(it);
      if (e[12] !== it.tx || e[13] !== it.ty || e[14] !== it.tz) { it.wc.copy(it.c).applyMatrix4(o.matrixWorld); it.tx = e[12]; it.ty = e[13]; it.tz = e[14]; }
      const dx = it.wc.x - cx, dy = it.wc.y - cy, dz = it.wc.z - cz, lim = rangeFor(it.unitR, D) * mul + it.r;
      const m = dx * dx + dy * dy + dz * dz > lim * lim ? HIDE : SHOW;
      if (o.layers.mask !== m) o.layers.mask = m;
    }
  }
}
