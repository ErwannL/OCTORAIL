// Audit des chevauchements d'assets 3D statiques (boîtes englobantes monde).
// Usage : node tools/overlap-audit.cjs [seuil=0.15] [json_sortie]
// Serveur sur http://localhost:8787 (PORT=8787 node server/server.js) après `npx vite build`.
// Unités comparées : un « prop » = groupe racine (enfant d'un conteneur à >12 enfants ou de la scène), une instance d'InstancedMesh
// (les InstancedMesh d'un même Kit partageant la même matrice = un seul prop), ou une composante connexe d'un très grand maillage fusionné.
// Ignorés : terrain, pièces de voie (userData.trackPart), transparents (bulles, eau, verre), lignes / points / sprites, décalques plats,
// végétation (userData.flora / matériau FLORA), objets animés connus (trains, joueur, particules).
// Paire signalée si le volume d'intersection dépasse `seuil` × le plus petit volume ET chaque axe se recouvre de plus de 0,15 m.
const { chromium } = require('playwright');
const TH = +(process.argv[2] || 0.15), OUT = process.argv[3];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.setDefaultTimeout(900000);
  await p.goto('http://localhost:8787/?debug', { waitUntil: 'load', timeout: 180000 }); await p.waitForFunction(() => !document.body.classList.contains('loading'), null, { timeout: 180000 });
  await p.evaluate(() => document.getElementById('play-solo').click());
  await p.waitForFunction(() => window.__oct && __oct.train && __oct.train.head, null, { timeout: 300000 });
  await p.waitForFunction(() => __oct.VOX.ready, null, { timeout: 900000 }); // collision construite en tâche de fond : attendre toutes les zones
  for (let i = 0; i < 30; i++) await p.evaluate(() => __oct.ui.advance(true));
  await p.waitForTimeout(4000); // laisse les mondes différés (setTimeout) se construire
  const res = await p.evaluate((TH) => {
    const o = __oct, T = o.THREE, scene = o.scene;
    // zones auditées : Moyeu (r < 110) + 130 m autour de chaque terminus (villes, sites des mondes)
    const zones = [{ x: 0, z: 0, r: 110, name: 'Moyeu' }];
    for (const n of o.net.nodes.values()) if (/^T\d/.test(n.id)) zones.push({ x: n.p.x, z: n.p.z ?? n.p.y, r: 130, name: n.id });
    const zoneOf = (x, z) => { for (const zn of zones) if (Math.hypot(x - zn.x, z - zn.z) < zn.r) return zn.name; return null; };
    const skipObj = new Set();
    const mark = x => x && x.traverse && x.traverse(c => skipObj.add(c));
    try { mark(o.train && o.train.group); mark(o.player && o.player.avatar); } catch (e) {}
    if (o.train && o.train.cars) o.train.cars.forEach(c => mark(c.group || c.mesh || c));
    const isSkipped = m => {
      if (skipObj.has(m)) return true;
      for (let a = m; a; a = a.parent) { const u = a.userData || {}; if (u.trackPart || u.terrain || u.noAudit || u.flora) return true; if (a === o.terrainRef?.mesh) return true; }
      const mt = Array.isArray(m.material) ? m.material[0] : m.material;
      if (!mt || mt.transparent || mt.opacity < 1 || mt.visible === false) return true;
      if (m.isPoints || m.isLine || m.isSprite || m.isSkinnedMesh) return true;
      if (!m.visible) return true;
      if (mt.vertexColors && mt.metalness === 0 && (mt.roughness === 0.92 || mt.roughness === 0.85) && mt.flatShading) return true; // végétation (FLORA_MAT)
      return false;
    };
    const units = []; // {box, src, label, zone}
    const box = new T.Box3(), tmp = new T.Box3(), mtx = new T.Matrix4();
    // racine d'un prop : l'ancêtre le plus haut (sous la scène) dont l'emprise reste < 24 m (un bâtiment, une machine) ; au-delà = conteneur (ville, Moyeu)
    const ext = new Map(), _b = new T.Box3(), _s = new T.Vector3();
    const extent = a => { if (!ext.has(a)) { _b.setFromObject(a); _b.getSize(_s); ext.set(a, _b.isEmpty() ? 0 : Math.max(_s.x, _s.z)); } return ext.get(a); };
    const rootOf = m => { let r = m; while (r.parent && r.parent !== scene && !r.parent.isScene && extent(r.parent) < 24) r = r.parent; return r; };
    const labelOf = m => { const r = rootOf(m); let nm = ''; for (let a = m; a && !nm; a = a.parent) nm = a.name; const mt = Array.isArray(m.material) ? m.material[0] : m.material; return (nm || r.type) + '#' + (r.parent ? r.parent.children.indexOf(r) : 0) + ':' + (mt?.color ? mt.color.getHexString() : '') + ':' + r.uuid.slice(0, 4); };
    const big = 40;
    // composantes connexes d'un grand maillage fusionné (Kit) : union-find sur l'index
    const comps = (geo) => {
      const P = geo.attributes.position, n = P.count, par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i;
      const f = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
      const I = geo.index; if (!I) return null;
      for (let t = 0; t < I.count; t += 3) { const a = f(I.getX(t)), b2 = f(I.getX(t + 1)), c = f(I.getX(t + 2)); par[b2] = a; par[f(c)] = a; }
      const mp = new Map(); const v = new T.Vector3();
      for (let i = 0; i < n; i++) { const r = f(i); let bb = mp.get(r); if (!bb) mp.set(r, bb = new T.Box3()); v.fromBufferAttribute(P, i); bb.expandByPoint(v); }
      return [...mp.values()];
    };
    const byRoot = new Map();
    scene.updateMatrixWorld(true);
    scene.traverse(m => {
      if (!m.isMesh || isSkipped(m)) return;
      const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); if (!g.boundingBox || g.boundingBox.isEmpty()) return;
      if (m.isInstancedMesh) {
        for (let i = 0; i < m.count; i++) {
          m.getMatrixAt(i, mtx); mtx.premultiply(m.matrixWorld);
          tmp.copy(g.boundingBox).applyMatrix4(mtx);
          const key = 'I' + mtx.elements.map(e => e.toFixed(2)).join(',');
          let u = byRoot.get(key); if (!u) byRoot.set(key, u = { box: new T.Box3(), src: key, label: 'inst:' + (m.name || m.material.name || m.material.color?.getHexString() || '?') });
          u.box.union(tmp);
        }
        return;
      }
      tmp.copy(g.boundingBox).applyMatrix4(m.matrixWorld);
      const sz = tmp.getSize(new T.Vector3());
      if (Math.max(sz.x, sz.z) > big) {
        const cs = comps(g); if (!cs) return;
        for (const c of cs) { c.applyMatrix4(m.matrixWorld); units.push({ box: c, src: 'M' + m.uuid, label: 'merged:' + (m.name || labelOf(m)) + ':' + m.material.color?.getHexString() }); }
        return;
      }
      const r = rootOf(m), key = 'R' + r.uuid;
      let u = byRoot.get(key); if (!u) byRoot.set(key, u = { box: new T.Box3(), src: key, label: labelOf(m), par: r.parent, idx: r.parent ? r.parent.children.indexOf(r) : 0 });
      u.box.union(tmp);
    });
    for (const u of byRoot.values()) units.push(u);
    const U = [];
    for (const u of units) {
      const s = u.box.getSize(new T.Vector3());
      if (s.y < 0.06 || Math.max(s.x, s.z) > 60) continue;  // décalques plats / très grands volumes (dômes, sol)
      const c = u.box.getCenter(new T.Vector3()); const zn = zoneOf(c.x, c.z); if (!zn) continue;
      u.zone = zn; u.vol = Math.max(1e-4, s.x * s.y * s.z); u.c = c; U.push(u);
    }
    // grille spatiale
    const cell = 12, grid = new Map();
    U.forEach((u, i) => { for (let x = Math.floor(u.box.min.x / cell); x <= Math.floor(u.box.max.x / cell); x++) for (let z = Math.floor(u.box.min.z / cell); z <= Math.floor(u.box.max.z / cell); z++) { const k = x + ',' + z; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); } });
    const seen = new Set(), hits = [];
    for (const l of grid.values()) for (let a = 0; a < l.length; a++) for (let c = a + 1; c < l.length; c++) {
      const i = Math.min(l[a], l[c]), j = Math.max(l[a], l[c]), k = i + ':' + j; if (seen.has(k)) continue; seen.add(k);
      const A = U[i], B = U[j]; if (A.src === B.src) continue;
      // pièces d'un même assemblage ajoutées à la suite dans le même conteneur (ex. machines du Moyeu : un Mesh par matériau) = attaches voulues
      if (A.par && A.par === B.par && Math.abs(A.idx - B.idx) <= 8) continue;
      if (!A.box.intersectsBox(B.box)) continue;
      const I = A.box.clone().intersect(B.box), s = I.getSize(new T.Vector3());
      if (s.x < 0.15 || s.y < 0.15 || s.z < 0.15) continue;
      const iv = s.x * s.y * s.z, ratio = iv / Math.min(A.vol, B.vol);
      if (ratio < TH) continue;
      hits.push({ zone: A.zone, ratio: +ratio.toFixed(2), a: A.label, b: B.label, at: I.getCenter(new T.Vector3()).toArray().map(v => +v.toFixed(1)), sa: A.box.getSize(new T.Vector3()).toArray().map(v => +v.toFixed(1)), sb: B.box.getSize(new T.Vector3()).toArray().map(v => +v.toFixed(1)) });
    }
    hits.sort((x, y) => y.ratio - x.ratio);
    return { units: U.length, zones: zones.map(z => z.name), hits };
  }, TH);
  console.log(`unités auditées : ${res.units} — zones : ${res.zones.join(', ')} — paires > ${TH} : ${res.hits.length}`);
  for (const h of res.hits.slice(0, 80)) console.log(`${h.zone.padEnd(6)} ${String(h.ratio).padStart(5)}  ${h.a}  <->  ${h.b}  @ ${h.at.join(',')}  [${h.sa}] [${h.sb}]`);
  if (OUT) require('fs').writeFileSync(OUT, JSON.stringify(res, null, 1));
  await b.close();
})();
