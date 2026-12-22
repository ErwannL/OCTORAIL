// OCTORAIL — événements de monde (GDD §10) : météorites, train fantôme, ruée, éternuement du Colosse, panne de Néon-Bas,
// gravité en grève sur l'Archipel, heure de pointe en Chronocline.
// Le calendrier vient de l'horloge (Date.now()) : tous les joueurs d'un salon vivent le même événement sans message réseau.
import * as THREE from 'three';
import { buildSteamLoco, buildWagonModel } from '../world/models.js';
import { TRAIN_MODS } from './train.js';
import { t } from '../i18n.js';

export const SLOT = 210, START = 45; // s : un créneau toutes les 3 min 30, l'événement démarre à 45 s
export const DUR = { meteores: 60, fantome: 80, ruee: 90, eternuement: 7, panne: 40, gravite: 60, pointe: 45 };
const LOCAL = { 0: 'eternuement', 1: 'panne', 2: 'gravite', 3: 'pointe' };
const h01 = n => { const x = Math.sin(n * 91.7 + 13.3) * 43758.5453; return x - Math.floor(x); };
// événement prévu pour un créneau dans un monde donné : celui du monde une fois sur deux, sinon un événement général
export function eventFor(slot, world) { if (LOCAL[world] && h01(slot) < 0.5) return LOCAL[world]; return ['meteores', 'fantome', 'ruee'][Math.floor(h01(slot + 0.5) * 3)]; }

const _p = new THREE.Vector3(), _t = new THREE.Vector3();

export function createEvents({ scene, net, terrain, ui, audio, sparks, smoke, player, train, riches, addCredits, stats, S, BIOMES }) {
  const fx = { dark: 0, gMul: 1 }; let cur = null, lastSlot = -1, clock = 0;
  // ---- météorites
  const mGeo = new THREE.IcosahedronGeometry(0.7, 0), mMat = new THREE.MeshBasicMaterial({ color: '#ffb060' }), sMat = new THREE.MeshStandardMaterial({ color: '#201a2c', emissive: '#8fd0ff', emissiveIntensity: 1.6, flatShading: true, roughness: 0.3 });
  const falling = [], shards = []; let mNext = 0;
  const mk = (mat) => { const m = new THREE.Mesh(mGeo, mat); m.userData.noCollide = true; m.userData.noCull = true; scene.add(m); return m; };
  function meteor() {
    const a = Math.random() * Math.PI * 2, d = 18 + Math.random() * 70, c = player.mode === 'cab' && train().head ? train().head : player.pos;
    const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (net.nearest(x, z, 6)) return; // jamais sur la voie
    falling.push({ m: mk(mMat), to: new THREE.Vector3(x, terrain.heightAt(x, z), z), from: new THREE.Vector3(x + 60, 170, z - 40), t: 0 });
  }
  function updateMeteors(dt, on) {
    if (on && (mNext -= dt) <= 0) { mNext = 1.1 + Math.random() * 1.2; meteor(); }
    for (let i = falling.length - 1; i >= 0; i--) { const f = falling[i]; f.t += dt / 1.9; f.m.position.lerpVectors(f.from, f.to, Math.min(1, f.t)); f.m.rotation.x += dt * 9;
      for (let k = 0; k < 2; k++) sparks.emit(f.m.position.clone(), new THREE.Vector3((Math.random() - 0.5) * 3, 5, (Math.random() - 0.5) * 3), { life: 0.7, size: 1.1, color: k ? '#ff7a2a' : '#ffe0a0' });
      if (f.t < 1) continue;
      falling.splice(i, 1); scene.remove(f.m); const d = f.to.distanceTo(player.pos);
      for (let k = 0; k < 40; k++) sparks.emit(f.to.clone(), new THREE.Vector3((Math.random() - 0.5) * 16, Math.random() * 12, (Math.random() - 0.5) * 16), { life: 0.9, size: 0.6, color: k % 2 ? '#ffb347' : '#8fd0ff' });
      if (d < 90) { audio.noiseBurst?.(audio.now, 0.8, 220, 0.6, Math.max(0.05, 0.6 - d / 180), 'lowpass'); stats.kick = Math.max(stats.kick || 0, 0.35 - d / 300); }
      if (shards.length < 14) { const m = mk(sMat); m.scale.setScalar(0.55); m.position.copy(f.to).y += 0.4; shards.push({ m, life: 75 }); }
    }
    for (let i = shards.length - 1; i >= 0; i--) { const s = shards[i]; s.life -= dt; s.m.rotation.y += dt; if (s.life <= 0) { scene.remove(s.m); shards.splice(i, 1); } }
  }
  // ---- train fantôme : roule devant vous ; rester dans son sillage remplit la jauge
  let ghost = null, gMesh = null;
  function ghostMesh() {
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: '#7fe9ff', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false });
    const cars = [buildSteamLoco('#ffffff'), buildWagonModel('dortoir'), buildWagonModel('dortoir')];
    for (const c of cars) { c.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = false; } if (o.isSprite) o.visible = false; o.userData.noCollide = true; o.userData.noCull = true; }); if (c.userData.beam) c.userData.beam.visible = false; g.add(c); }
    g.userData.cars = cars; return g;
  }
  function step(o, d) { // avance d'une distance d sur le réseau, au plus droit
    for (let rem = d, g = 0; rem > 0 && g < 6; g++) { const e = net.edges[o.e], end = o.u > 0 ? e.len : 0, room = Math.abs(end - o.s);
      if (rem <= room) { o.s += o.u * rem; return true; }
      rem -= room; const node = o.u > 0 ? e.b : e.a, ex = net.exits(node, o.e).filter(x => x.dot > 0.5); if (!ex.length) { o.s = end; return false; }
      const main = ex.filter(x => !x.branch), ch = (main.length ? main : ex).reduce((a, b) => Math.abs(b.lat) < Math.abs(a.lat) ? b : a), ne = net.edges[ch.edge]; o.e = ch.edge; o.u = ne.a === node ? 1 : -1; o.s = o.u > 0 ? 0 : ne.len; }
    return true;
  }
  function spawnGhost() {
    const tr = train(); if (player.mode !== 'cab' || !tr.head || Math.abs(tr.speed) < 3 || tr.mv < 0) return false;
    const sg = tr.segs[0]; ghost = { e: sg.e, s: sg.a, u: sg.u, trail: [], k: 0, wait: 0 }; step(ghost, 55); gMesh ||= ghostMesh(); scene.add(gMesh); audio.whistle?.(2, null, 0.1); return true;
  }
  function endGhost() { if (ghost) { ghost = null; scene.remove(gMesh); ui.progress(null); } }
  function updateGhost(dt, time) {
    if (!ghost) { if (cur.want) return; if (spawnGhost()) ui.toast(t('ev.fantome.go'), true); return; }
    const tr = train(), d = ghost.pos ? ghost.pos.distanceTo(tr.head) : 55;
    // il s'adapte à votre allure (rattrapable avec n'importe quelle loco), mais il faut rouler franchement pour tenir le sillage
    const sp = Math.abs(tr.speed), v = Math.max(tr.vmax * 0.3, d < 24 ? sp + 3 : d > 42 ? sp * 0.7 : sp * 0.97);
    const ok = step(ghost, v * dt);
    net.sample(ghost.e, ghost.s, _p, _t); _t.multiplyScalar(ghost.u); ghost.pos = (ghost.pos || new THREE.Vector3()).copy(_p);
    const last = ghost.trail[0]; if (!last || last.p.distanceTo(_p) > 0.8) { ghost.trail.unshift({ p: _p.clone(), d: _t.clone() }); if (ghost.trail.length > 40) ghost.trail.pop(); }
    gMesh.userData.cars.forEach((c, i) => { let need = i ? 1.5 + i * 7 : 0, q = { p: _p, d: _t }; for (const tp of ghost.trail) { if (need <= 0) break; need -= q.p.distanceTo(tp.p); q = tp; }
      c.visible = need <= 1; c.position.copy(q.p); c.position.y += 0.4 + Math.sin(time * 2 + i) * 0.12; c.lookAt(q.p.x + q.d.x, c.position.y + q.d.y, q.p.z + q.d.z); });
    if (Math.random() < 0.5) smoke.emit(_p.clone().setY(_p.y + 5), new THREE.Vector3(0, 2, 0), { life: 2, size: 1.6, color: '#8fe0ff', alpha: 0.3 });
    if (player.mode === 'cab' && d < 50 && sp > tr.vmax * 0.4) ghost.k = Math.min(1, ghost.k + dt / 12); else ghost.k = Math.max(0, ghost.k - dt * 0.04);
    if (player.mode === 'cab') ui.progress(ghost.k, t('ev.fantome.bar', { d: Math.round(d) }));
    if (ghost.k >= 1) { S().ghosts = (S().ghosts | 0) + 1; addCredits(150, t('ev.fantome.win')); audio.fanfare?.(); const n = S().ghosts; endGhost(); cur.t = 0; ui.toast('👻 <i>' + t('ev.fantome.mem' + ((n - 1) % 4)) + '</i>', true); }
    else if (!ok || d > 420) { ui.toast(t('ev.fantome.lost')); endGhost(); cur.t = 0; }
  }
  // ---- cycle
  function begin(type, world) {
    if (cur) end(); cur = { type, t: DUR[type], world, age: 0 };
    ui.toast(t('ev.' + type + '.start', { w: BIOMES[world]?.name || '' }), true); audio.beeps?.(3, 420);
    if (type === 'ruee') { riches.setRush(world); riches.regrow(world); }
    if (type === 'pointe') TRAIN_MODS.surge = 1.45;
    if (type === 'panne') audio.tone?.(audio.now, 220, 1.6, { type: 'sawtooth', vol: 0.12, glide: 0.12 });
  }
  function end() {
    const c = cur; cur = null; if (!c) return;
    if (c.type === 'ruee') riches.setRush(-1);
    if (c.type === 'pointe') TRAIN_MODS.surge = 1;
    if (c.type === 'fantome') endGhost();
    if (!['fantome', 'eternuement'].includes(c.type)) ui.toast(t('ev.end'));
  }
  return {
    fx, shards,
    get current() { return cur; }, get ghost() { return ghost; },
    trigger: begin, stop: end,
    foot(player, pressE) {
      for (let i = 0; i < shards.length; i++) if (shards[i].m.position.distanceTo(player.pos) < 2.8) { if (pressE) { scene.remove(shards[i].m); shards.splice(i, 1); addCredits(25, t('ev.shard')); } return t('ev.shard.take'); }
      return null;
    },
    update(dt, time, { world, far, busy }) {
      clock += dt;
      const now = Date.now() / 1000, slot = Math.floor(now / SLOT), ph = now - slot * SLOT;
      // début d'un créneau : seulement dans un monde, jamais pendant un dialogue ; on tolère 20 s de retard puis on laisse passer
      if (!cur && slot !== lastSlot && ph > START && clock > 30) { if (ph > START + 20) lastSlot = slot; else if (far && !busy) { lastSlot = slot; begin(eventFor(slot, world), world); } }
      const T = cur?.type; if (cur) { cur.t -= dt; cur.age += dt; }
      updateMeteors(dt, T === 'meteores');
      if (T === 'fantome') updateGhost(dt, time);
      if (T === 'eternuement') {
        if (!cur.boom) { stats.kick = Math.max(stats.kick || 0, 0.03 + cur.age * 0.03); if (cur.age > 3.5) { cur.boom = true; stats.kick = 1.1; audio.noiseBurst?.(audio.now, 1.8, 260, 0.4, 0.9, 'lowpass'); ui.toast(t('ev.eternuement.boom'), true);
          if (player.mode === 'foot') { player.vel.y = 15; player.onGround = false; } else if (player.mode === 'cab') { const tr = train(); tr.speed = Math.max(-tr.vmax, Math.min(tr.vmax * 1.3, tr.speed + Math.sign(tr.speed || 1) * 14)); }
          for (let k = 0; k < 60; k++) smoke.emit(player.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 30, Math.random() * 3, (Math.random() - 0.5) * 30)), new THREE.Vector3(0, 5 + Math.random() * 5, 0), { life: 2.4, size: 2.5, color: '#c9d98f', alpha: 0.4 }); riches.regrow(0); } }
      }
      fx.gMul += ((T === 'gravite' ? 0.22 : 1) - fx.gMul) * Math.min(1, dt * 3);
      fx.dark += ((T === 'panne' ? 0.82 + (Math.random() < 0.04 ? -0.5 : 0) : 0) - fx.dark) * Math.min(1, dt * 6);
      if (cur && cur.t <= 0) end();
    },
  };
}
