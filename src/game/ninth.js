// OCTORAIL — la neuvième voie. Quand les huit gardiens sont rentrés, une voie de lumière monte du Moyeu vers le ciel ;
// la locomotive des Bâtisseurs peut l'emprunter (depuis l'Observatoire). Cinématique de fin, puis retour au jeu.
import * as THREE from 'three';
import { buildLoco, buildWagon } from './train.js';
import { BIOMES } from '../world/biomes.js';
import { t } from '../i18n.js';

const LEN = 34, _a = new THREE.Vector3(), _b = new THREE.Vector3(), _u = new THREE.Vector3();
export function createNinth({ scene, sparks, audio, ui }) {
  // hélice à deux tours autour du Moyeu puis tangente vers le ciel
  const pts = []; for (let i = 0; i <= 44; i++) { const k = i / 44, a = k * Math.PI * 4, r = 46 + k * 34; pts.push(new THREE.Vector3(Math.cos(a) * r, 5 + 190 * k * k + 12 * k, -Math.sin(a) * r)); }
  for (let i = 1; i <= 10; i++) pts.push(new THREE.Vector3(80 + i * 10, 207 + i * 84, -i * 46));
  const curve = new THREE.CatmullRomCurve3(pts), L = curve.getLength(); curve.arcLengthDivisions = 1200; curve.updateArcLengths();
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const flag = o => { Object.assign(o.userData, { noCollide: true, noCull: true, noChunk: true }); o.frustumCulled = false; return o; };
  const side = (u, out) => { curve.getTangentAt(u, _u); return out.set(-_u.z, 0, _u.x).normalize(); };
  const railMat = new THREE.MeshBasicMaterial({ color: '#fff2c8', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const s of [-1, 1]) { const rp = []; for (let i = 0; i <= 260; i++) { const u = i / 260; rp.push(curve.getPointAt(u, new THREE.Vector3()).addScaledVector(side(u, _a), s * 0.75)); }
    root.add(flag(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp), 700, 0.09, 5), railMat))); }
  const N = Math.floor(L / 3), ties = flag(new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.08, 0.5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }), N));
  { const m = new THREE.Matrix4(), q = new THREE.Object3D(), cols = BIOMES.map(b => new THREE.Color(b.skyBot).lerp(new THREE.Color(b.sun), 0.35)), c = new THREE.Color();
    for (let i = 0; i < N; i++) { const u = i / N; curve.getPointAt(u, q.position); curve.getTangentAt(u, _u); q.lookAt(_b.copy(q.position).add(_u)); q.updateMatrix(); ties.setMatrixAt(i, m.copy(q.matrix)); const f = u * 24 % 8, k = Math.floor(f); ties.setColorAt(i, c.copy(cols[k]).lerp(cols[(k + 1) % 8], f - k)); } }
  root.add(ties);
  // étoiles, visibles à mesure qu'on monte
  const sg = new THREE.BufferGeometry(), sp = new Float32Array(1500 * 3); for (let i = 0; i < 1500; i++) { _a.randomDirection(); _a.y = Math.abs(_a.y) * 1.1 - 0.25; _a.normalize().multiplyScalar(850); sp.set([_a.x, _a.y, _a.z], i * 3); } sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = flag(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }))); stars.visible = false; scene.add(stars);
  const sub = document.createElement('div'); sub.id = 'ninth-sub'; document.getElementById('ui').appendChild(sub);

  let run = null; const LINES = 7;
  const place = (o, dist) => { const u = Math.max(0, Math.min(1, dist / L)); curve.getPointAt(u, o.position); curve.getTangentAt(u, _u); o.lookAt(_b.copy(o.position).add(_u)); o.position.y += 0.15; };
  return {
    show(on) { root.visible = on || !!run; },
    get active() { return !!run; }, get k() { return run ? run.k : 0; }, get dark() { return run ? Math.min(1, Math.max(0, (run.k - 0.25) / 0.5)) : 0; },
    start(wagons, done) {
      if (run) return; root.visible = true; stars.visible = true;
      const cars = [buildLoco('batisseur'), ...wagons.slice(0, 5).map(buildWagon)]; for (const c of cars) { c.traverse(o => { o.userData.noCollide = true; o.userData.noCull = true; }); scene.add(c); }
      run = { t: 0, k: 0, cars, done, line: -1 }; ui.letterbox(true); audio.whistle?.(2.2); audio.fanfare?.();
    },
    update(dt, time) {
      railMat.opacity = 0.65 + Math.sin(time * 2) * 0.2;
      if (!run) return; run.t += dt; run.k = Math.min(1, run.t / LEN); const e = run.k ** 1.7, head = 40 + (L - 90) * e; run.head = head;
      let back = 0; for (const c of run.cars) { const l = c.userData.length; place(c, head - back - l / 2); back += l; for (const w of c.userData.wheels) w.rotation.x += dt * 14; c.userData.tick?.(dt, 30); }
      const lo = run.cars[0]; for (const ch of lo.userData.chimneys) if (Math.random() < 0.7) sparks.emit(lo.localToWorld(ch.p.clone()), new THREE.Vector3((Math.random() - 0.5) * 2, 5, (Math.random() - 0.5) * 2), { life: 1.4, size: 1.1, color: ch.color });
      if (run.k < 0.4 && Math.random() < dt * 3) { const p = new THREE.Vector3((Math.random() - 0.5) * 120, 40 + Math.random() * 60, (Math.random() - 0.5) * 120), col = BIOMES[Math.floor(Math.random() * 8)].skyBot; for (let n = 0; n < 40; n++) sparks.emit(p, new THREE.Vector3().randomDirection().multiplyScalar(14), { life: 1.5, size: 1, color: col }); }
      stars.position.copy(lo.position); stars.material.opacity = this.dark;
      const ln = Math.min(LINES - 1, Math.floor((run.t - 1.5) / ((LEN - 3) / LINES))); if (ln !== run.line && ln >= 0) { run.line = ln; sub.textContent = t('ninth.' + ln); sub.classList.remove('on'); void sub.offsetWidth; sub.classList.add('on'); }
      if (run.t > LEN - 1.4 && !run.fade) { run.fade = true; ui.fade(true, true); }
      if (run.t >= LEN) { for (const c of run.cars) scene.remove(c); const d = run.done; run = null; stars.visible = false; sub.classList.remove('on'); ui.letterbox(false); setTimeout(() => ui.fade(false, true), 300); d?.(); }
    },
    camera(cam, time) { // plan large au départ, puis poursuite latérale, puis dans le sillage vers les étoiles
      const lo = run.cars[0].position, k = run.k; let want;
      if (k < 0.3) want = _a.set(Math.cos(time * 0.12) * 26, 13, Math.sin(time * 0.12) * 26).add(lo).setY(lo.y + 9);
      else { const u = Math.max(0, (run.head - (k < 0.68 ? 14 : 46)) / L); curve.getPointAt(u, _a); side(u, _b); want = _a.addScaledVector(_b, k < 0.68 ? 20 : 5); want.y += k < 0.68 ? 5 : 11; }
      if (!run.cam) { run.cam = true; cam.position.copy(want); } else cam.position.lerp(want, 0.06); cam.lookAt(lo);
    },
  };
}
