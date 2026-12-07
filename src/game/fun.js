// OCTORAIL — le plaisir de conduire.
//  · Anneaux du Vent : cerceaux dorés au-dessus des longues lignes droites → poussée, carillon, combo de crédits.
//  · Livraisons : à l'arrêt en gare, un colis à porter ailleurs avant la fin du chrono (récompense ∝ distance,
//    bonus « arrêt parfait », « annoncé au sifflet », record par trajet). Échec = colis livré à moitié prix, jamais de punition.
//  · Wagon d'or fugueur : de temps en temps, un wagonnet d'or file devant vous sur la voie : rattrapez-le !
//  · Sensations : lignes de vent à grande vitesse, coup de focale à la poussée, compteur de combo.
// Tout est LOCAL (chaque joueur ses anneaux, ses colis) ; seuls les crédits passent par addCredits (partagés).
// Placement procédural depuis net à l'exécution : aucun identifiant d'arête codé en dur.
import * as THREE from 'three';
import { t } from '../i18n.js';
import { mulberry } from '../util/noise.js';
import { STAGES } from './state.js';
const FIND = STAGES.findIndex(s => s.id === 'find');

const STATION_KINDS = { hub: 'fun.st.hub', terminus: 'fun.st.term', spur: 'fun.st.spur' };
const COMBO_WINDOW = 6;       // s entre deux anneaux pour garder la chaîne
const RING_RESPAWN = 75;      // s
const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1);
const fmt = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

const CSS = `
#fun-hud{position:absolute;top:186px;left:16px;display:flex;flex-direction:column;align-items:flex-start;gap:6px;pointer-events:none;z-index:6}
#fun-combo{font-family:'Rye',serif;font-size:30px;color:#ffe3a8;text-shadow:0 0 12px #ffb300,0 2px 0 #6b4a12;opacity:0;transition:opacity .3s;white-space:nowrap}
#fun-combo small{font-family:'Chakra Petch',sans-serif;font-size:12px;letter-spacing:2px;color:#ffd27a;display:block}
#fun-combo.on{opacity:1}#fun-combo.pop{animation:funpop .35s}
#fun-combo{transform-origin:left center}@keyframes funpop{0%{transform:scale(1.5)}100%{transform:scale(1)}}
#fun-bar{margin-top:4px;width:150px;height:4px;background:rgba(0,0,0,.4);border-radius:2px;overflow:hidden;opacity:0;transition:opacity .3s}#fun-bar.on{opacity:1}
#fun-bar i{display:block;height:100%;background:linear-gradient(90deg,#ffb300,#fff2b0)}
#fun-job{background:var(--panel,rgba(22,16,11,.82));border:1px solid var(--line,#d4a54a88);border-left:4px solid #5fd38a;border-radius:8px;padding:6px 12px;font-size:14px;color:#f6e9d0;display:none;white-space:nowrap}
#fun-job b{color:#ffe3a8}#fun-job .tm{font-family:'Rye',serif;font-size:18px;margin-left:8px;color:#9ff0b8}
#fun-job.late{border-left-color:#ff7a4a}#fun-job.late .tm{color:#ff9a6a}
#fun-job.gold{border-left-color:#ffc84a}
#fun-wind{position:absolute;inset:0;pointer-events:none;z-index:2;opacity:0;
 background:repeating-conic-gradient(from 0deg at 50% 52%,rgba(255,255,255,.0) 0deg 5deg,rgba(255,250,235,.55) 5.3deg,rgba(255,255,255,0) 5.6deg 11deg);
 -webkit-mask:radial-gradient(ellipse at 50% 52%,transparent 34%,#000 78%);mask:radial-gradient(ellipse at 50% 52%,transparent 34%,#000 78%);animation:funwind .25s steps(3) infinite}
@keyframes funwind{0%{transform:rotate(0deg) scale(1)}33%{transform:rotate(1.7deg) scale(1.03)}66%{transform:rotate(3.4deg) scale(1.01)}}
`;

export function createFun(ctx) {
  const { scene, net, terrain, ui, audio, sparks, camera, input, BIOMES } = ctx;
  const train = () => ctx.train(), S = () => ctx.S(), player = ctx.player;

  // ---------------------------------------------------------------- HUD
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const hud = document.createElement('div'); hud.id = 'fun-hud';
  hud.innerHTML = '<div id="fun-combo"></div><div id="fun-bar"><i></i></div><div id="fun-job"></div>';
  const wind = document.createElement('div'); wind.id = 'fun-wind';
  const host = document.getElementById('hud') || document.body; host.appendChild(wind); host.appendChild(hud);
  const $combo = hud.querySelector('#fun-combo'), $bar = hud.querySelector('#fun-bar'), $barI = $bar.firstChild, $job = hud.querySelector('#fun-job');

  // ---------------------------------------------------------------- données réseau (calculées au 1er update)
  let stations = null, rings = [], ringMesh = null;
  function stationPos(n) { // position 3D (y des rails) au noeud
    const e = net.edges[n.edges[0]]; const p = e.a === n.id ? e.pts[0] : e.pts[e.pts.length - 1];
    return new THREE.Vector3(p.x, p.y, p.z);
  }
  function init() {
    stations = [];
    for (const n of net.nodes.values()) {
      if (!STATION_KINDS[n.kind] || !n.edges.length) continue;
      const w = BIOMES[n.world]; stations.push({ id: n.id, pos: stationPos(n), name: t(STATION_KINDS[n.kind], { w: w ? w.name : '?' }), color: w?.color });
    }
    // anneaux : sur les longues lignes droites, loin des noeuds (aiguillages, villes, gares), hors tunnels
    const avoid = [...net.nodes.values()].filter(n => n.edges.length !== 2 || STATION_KINDS[n.kind]).map(n => n.p);
    const farFromNodes = p => { for (const q of avoid) if ((q.x - p.x) ** 2 + (q.y - p.z) ** 2 < 75 * 75) return false; return p.x * p.x + p.z * p.z > 190 * 190; };
    const open = p => { try { return terrain.heightAt(p.x, p.z) < p.y + 3; } catch { return true; } };
    const rnd = mulberry(4242), cand = [];
    const ta = new THREE.Vector3(), tb = new THREE.Vector3();
    for (const e of net.edges) {
      if (e.len < 240 || e.kind === 'ring') continue;
      for (let s = 90 + rnd() * 80; s < e.len - 160; s += 150 + rnd() * 120) {
        const n = 3 + Math.floor(rnd() * 3), gap = 24, span = gap * (n - 1);
        net.sample(e.id, s, _p, ta); net.sample(e.id, s + span, _s, tb);
        if (ta.dot(tb) < 0.975) continue; // pas assez droit
        const pts = [];
        for (let k = 0; k < n; k++) { const p = net.sample(e.id, s + k * gap, new THREE.Vector3(), _t); if (!farFromNodes(p) || !open(p)) { pts.length = 0; break; } pts.push([p, _t.clone()]); }
        if (pts.length) { cand.push(pts); s += span; }
      }
    }
    for (const chain of cand) chain.forEach(([p, tg], k) => rings.push({ p: p.clone().setY(p.y + 3.1), tg, chain: cand.indexOf(chain), k, last: k === chain.length - 1, gone: 0 }));
    if (rings.length) {
      ringMesh = new THREE.InstancedMesh(new THREE.TorusGeometry(3.1, 0.26, 5, 22), new THREE.MeshBasicMaterial({ color: '#ffc23a' }), rings.length);
      ringMesh.frustumCulled = false; ringMesh.name = 'fun-rings';
      rings.forEach((r, i) => { r.q = new THREE.Quaternion().setFromUnitVectors(_z, r.tg); r.i = i; setRing(r, 1, 0); });
      scene.add(ringMesh);
    }
  }
  function setRing(r, sc, spin) {
    _q.setFromAxisAngle(_z, spin).premultiply(r.q);
    _m.compose(r.p, _q, _s.setScalar(sc)); ringMesh.setMatrixAt(r.i, _m);
  }

  // ---------------------------------------------------------------- état
  const rec = () => (S().funRec ||= { combo: 0, rings: 0, jobs: 0, perfect: 0, best: {} });
  let combo = 0, comboT = 0, pending = 0, boost = 0, fovAdd = 0, popT = 0;
  let job = null, jobCool = 3, offered = null, offeredAt = -999, whistledAt = -99;
  let gold = null, goldT = 90 + Math.random() * 90, goldMesh = null;
  let hudT = 0, clock = 0, lastFov = null;

  // ---------------------------------------------------------------- anneaux
  function collect(r) {
    r.gone = RING_RESPAWN; setRing(r, 0.0001, 0);
    combo = comboT > 0 ? combo + 1 : 1; comboT = COMBO_WINDOW;
    const gain = Math.min(10, combo) * 2; pending += gain;
    boost = Math.min(14, boost + 5);
    const R = rec(); R.rings++; if (combo > R.combo) { R.combo = combo; if (combo >= 5) ui.toast(t('fun.comboRec', { n: combo })); }
    if (audio.ready) { const tt = audio.now, base = 72 + Math.min(12, combo); [0, 7, 12].forEach((d, i) => audio.tone(tt + i * 0.05, 440 * 2 ** ((base + d - 69) / 12), 0.35, { type: 'triangle', vol: 0.09 })); }
    for (let k = 0; k < 22; k++) { const a = Math.random() * Math.PI * 2; _p.set(Math.cos(a) * 3, Math.sin(a) * 3, 0).applyQuaternion(r.q).add(r.p);
      sparks.emit(_p.clone(), _p.clone().sub(r.p).multiplyScalar(2.5).addScaledVector(r.tg, 6), { life: 0.7, size: 0.45, color: Math.random() < 0.5 ? '#ffd24a' : '#fff4c0' }); }
    $combo.innerHTML = `×${combo} <small>${t(combo > 1 ? 'fun.chain' : 'fun.ring')} · +${pending} ◈</small>`;
    $combo.classList.add('on'); $combo.classList.remove('pop'); void $combo.offsetWidth; $combo.classList.add('pop');
  }
  function updateRings(dt, time, tr, driving) {
    if (!ringMesh) return;
    const h = tr.head, cam = camera.position;
    let dirty = false;
    for (const r of rings) {
      if (r.gone > 0) { r.gone -= dt; if (r.gone <= 0) { setRing(r, 1, 0); dirty = true; } continue; }
      const dx = r.p.x - cam.x, dz = r.p.z - cam.z;
      if (dx * dx + dz * dz < 250 * 250) { setRing(r, 1 + Math.sin(time * 3 + r.k) * 0.05, time * 0.8 + r.k); dirty = true; }
      if (driving && h) { const ex = r.p.x - h.x, ez = r.p.z - h.z, ey = r.p.y - h.y; if (ex * ex + ez * ez < 4.5 * 4.5 && Math.abs(ey) < 6) { collect(r); dirty = true; } }
    }
    if (dirty) ringMesh.instanceMatrix.needsUpdate = true;
  }
  function updateCombo(dt) {
    if (comboT > 0) {
      comboT -= dt; $bar.classList.add('on'); $barI.style.width = Math.max(0, comboT / COMBO_WINDOW * 100) + '%';
      if (comboT <= 0) { if (pending) ctx.addCredits(pending, t('fun.paid', { n: combo })); pending = 0; combo = 0; $combo.classList.remove('on'); $bar.classList.remove('on'); }
    }
  }

  // ---------------------------------------------------------------- livraisons
  function nearestStation(p, R) { let best = null, bd = R * R; for (const s of stations) { const d = s.pos.distanceToSquared(p); if (d < bd) { bd = d; best = s; } } return best; }
  function offerJob(from, tr) {
    const far = stations.filter(s => s !== from && s.pos.distanceTo(from.pos) > 250);
    if (!far.length) return;
    // préfère des trajets moyens (300–1500 m) ; parfois un long
    const pool = far.filter(s => { const d = s.pos.distanceTo(from.pos); return d < 1500; });
    const src = pool.length && Math.random() < 0.8 ? pool : far, to = src[Math.floor(Math.random() * src.length)];
    const d = to.pos.distanceTo(from.pos), v = Math.max(8, tr.def.maxSpeed * 0.55);
    const kinds = ['parcel', 'pass', 'letter', 'crate'], kind = kinds[Math.floor(Math.random() * kinds.length)];
    const time = Math.round(d * 1.7 / v + 50), reward = Math.round((25 + d * 0.09) * (tr.kind === 'draisine' ? 1.25 : 1));
    job = { from, to, kind, time, left: time, reward, d, t0: clock };
    offered = from; offeredAt = clock;
    ui.toast(t('fun.job.' + kind, { to: to.name, time: fmt(time), r: reward }), true);
    audio.pickup?.();
  }
  function deliver(tr, dist) {
    const R = rec(), late = job.left < 0;
    let pay = job.reward, extras = [];
    if (late) { pay = Math.round(pay * 0.5); extras.push(t('fun.late')); }
    else {
      if (dist < 12) { pay = Math.round(pay * 1.5); extras.push(t('fun.perfect')); R.perfect++; for (let k = 0; k < 30; k++) sparks.emit(tr.head.clone().setY(tr.head.y + 2), new THREE.Vector3((Math.random() - .5) * 8, 4 + Math.random() * 6, (Math.random() - .5) * 8), { life: 1, size: .5, color: '#9ff0b8' }); }
      if (clock - whistledAt < 25) { pay += Math.round(job.reward * 0.1); extras.push(t('fun.announced')); }
      const key = job.from.id + '>' + job.to.id, el = clock - job.t0;
      if (!R.best[key] || el < R.best[key]) { if (R.best[key]) extras.push(t('fun.record', { t: fmt(el) })); R.best[key] = Math.round(el * 10) / 10; }
    }
    R.jobs++;
    ctx.addCredits(pay, t('fun.delivered', { to: job.to.name }) + (extras.length ? ' · ' + extras.join(' · ') : ''));
    if (!late) audio.fanfare?.();
    job = null; jobCool = 5; // on peut enchaîner depuis la gare d'arrivée
  }
  function updateJobs(dt, tr, driving) {
    if (!driving || !tr.head) return;
    if (input.ah?.('whistle')) whistledAt = clock;
    const still = Math.abs(tr.speed) < 0.6;
    if (job) {
      job.left -= dt;
      if (job.left < -150) { ui.toast(t('fun.lost', { to: job.to.name })); job = null; jobCool = 20; return; }
      const d = Math.hypot(job.to.pos.x - tr.head.x, job.to.pos.z - tr.head.z);
      if (still && d < 34) deliver(tr, d);
      return;
    }
    jobCool -= dt;
    if (jobCool > 0 || !still) return;
    const s = nearestStation(tr.head, 34);
    // pas de nouvelle offre dans la gare où l'on vient d'en recevoir une (2 min) ; pas d'offre au Moyeu tant que la
    // quête de départ n'est pas lancée (la boussole doit guider le nouveau joueur vers l'Ouest, pas vers un colis)
    if (!s || (s === offered && clock - offeredAt < 120)) return;
    if ((S().stage | 0) < FIND && Math.hypot(s.pos.x, s.pos.z) < 150) return;
    offerJob(s, tr);
  }

  // ---------------------------------------------------------------- wagon d'or fugueur
  function buildGoldMesh() {
    const g = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: '#6b4422' }), brass = new THREE.MeshLambertMaterial({ color: '#c9962e', emissive: '#3a2400' }), au = new THREE.MeshBasicMaterial({ color: '#ffd54a' });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 3.2), wood); body.position.y = 1.2; g.add(body);
    for (const z of [-1.1, 1.1]) for (const x of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 10), brass); w.rotation.z = Math.PI / 2; w.position.set(x, 0.45, z); g.add(w); }
    for (let i = 0; i < 7; i++) { const n = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42 + Math.random() * 0.2, 0), au); n.position.set((Math.random() - .5) * 1.5, 1.9 + Math.random() * 0.35, (Math.random() - .5) * 2.4); g.add(n); }
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshBasicMaterial({ color: '#ff5a3a', side: THREE.DoubleSide })); flag.position.set(0.5, 3.4, -1.3); g.add(flag);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2), brass); pole.position.set(0.05, 2.9, -1.3); g.add(pole);
    return g;
  }
  function spawnGold(tr) {
    const sg = tr.segs[0], e = net.edges[sg.e];
    let s = sg.a + sg.u * 70; if (s < 5 || s > e.len - 5) return false;
    gold = { e: sg.e, s, u: sg.u, v: Math.max(6, tr.def.maxSpeed * 0.72), life: 75, stopped: false };
    goldMesh ||= buildGoldMesh(); scene.add(goldMesh); goldMesh.visible = true;
    ui.toast(t('fun.gold.spawn'), true); audio.whistle?.(0.6);
    return true;
  }
  function stepGold(dt) {
    let rem = gold.v * dt;
    for (let guard = 0; guard < 4 && rem > 0; guard++) {
      const e = net.edges[gold.e], end = gold.u > 0 ? e.len : 0, room = Math.abs(end - gold.s);
      if (rem <= room) { gold.s += gold.u * rem; break; }
      rem -= room; const node = gold.u > 0 ? e.b : e.a;
      const ex = net.exits(node, gold.e).filter(x => x.dot > 0.5);
      if (!ex.length) { gold.s = end; gold.stopped = true; break; }
      const ch = ex[Math.floor(Math.random() * ex.length)], ne = net.edges[ch.edge];
      gold.e = ch.edge; gold.u = ne.a === node ? 1 : -1; gold.s = gold.u > 0 ? 0 : ne.len;
    }
  }
  function updateGold(dt, time, tr, driving) {
    if (!gold) {
      if (!driving || Math.abs(tr.speed) < 4 || !stations) return;
      goldT -= dt; if (goldT <= 0) { goldT = 150 + Math.random() * 150; spawnGold(tr); }
      return;
    }
    gold.life -= dt;
    // ralentit un peu quand on est loin (rattrapable), file quand on colle
    const d = gold.pos ? gold.pos.distanceTo(tr.head) : 99;
    gold.v = gold.stopped ? 0 : Math.max(5, tr.def.maxSpeed * (d > 120 ? 0.5 : 0.78));
    stepGold(dt);
    net.sample(gold.e, gold.s, _p, _t); _t.multiplyScalar(gold.u);
    gold.pos = (gold.pos || new THREE.Vector3()).copy(_p);
    goldMesh.position.copy(_p); goldMesh.lookAt(_p.x + _t.x, _p.y + _t.y, _p.z + _t.z);
    goldMesh.position.y += Math.abs(Math.sin(time * 9)) * 0.08;
    if (Math.random() < 0.5) sparks.emit(_p.clone().setY(_p.y + 2.2), new THREE.Vector3((Math.random() - .5) * 2, 2 + Math.random() * 2, (Math.random() - .5) * 2), { life: 0.6, size: 0.35, color: '#ffd54a' });
    if (driving && d < 9) {
      const pay = 60 + Math.round(Math.random() * 60);
      ctx.addCredits(pay, t('fun.gold.caught')); audio.fanfare?.();
      for (let k = 0; k < 40; k++) sparks.emit(_p.clone().setY(_p.y + 2), new THREE.Vector3((Math.random() - .5) * 10, 3 + Math.random() * 8, (Math.random() - .5) * 10), { life: 1.1, size: .55, color: '#ffd54a' });
      endGold();
    } else if (gold.life <= 0 || d > 600) { ui.toast(t('fun.gold.lost')); endGold(); }
  }
  function endGold() { gold = null; if (goldMesh) { goldMesh.visible = false; scene.remove(goldMesh); } }

  // ---------------------------------------------------------------- HUD + sensations
  function updateHud(dt, tr, driving) {
    hudT -= dt; if (hudT > 0) return; hudT = 0.2;
    if (job && driving) {
      const d = Math.hypot(job.to.pos.x - tr.head.x, job.to.pos.z - tr.head.z);
      $job.style.display = 'block'; $job.className = job.left < 0 ? 'late' : '';
      $job.innerHTML = `${t('fun.icon.' + job.kind)} → <b>${job.to.name}</b> · ${Math.round(d)} m · ${job.reward} ◈<span class="tm">${job.left < 0 ? '+' + fmt(-job.left) : fmt(job.left)}</span>`;
    } else if (gold && driving) {
      $job.style.display = 'block'; $job.className = 'gold';
      $job.innerHTML = `${t('fun.gold.hud')} · ${Math.round(gold.pos ? gold.pos.distanceTo(tr.head) : 0)} m<span class="tm">${fmt(gold.life)}</span>`;
    } else $job.style.display = 'none';
  }
  function updateFeel(dt, tr, driving) {
    const v = Math.abs(tr.speed) + boost;
    const w = driving ? Math.max(0, Math.min(1, (v - 15) / 14)) * 0.75 : 0;
    const o = +wind.style.opacity || 0, no = o + (w - o) * Math.min(1, dt * 4);
    if (Math.abs(no - o) > 0.005 || (no === 0 && o !== 0)) wind.style.opacity = no < 0.01 ? 0 : no.toFixed(3);
    // coup de focale : additif, on retire l'ancien apport (les réglages restent maîtres de la base)
    if (lastFov !== null && camera.fov !== lastFov) fovAdd = 0; // réglages changés entre-temps : nouvelle base
    const target = driving ? boost * 0.9 + Math.max(0, Math.abs(tr.speed) - 18) * 0.25 : 0;
    const nf = fovAdd + (target - fovAdd) * Math.min(1, dt * 5);
    if (Math.abs(nf - fovAdd) > 0.01 || (nf !== 0 && Math.abs(nf) < 0.01)) { camera.fov += (Math.abs(nf) < 0.01 ? 0 : nf) - fovAdd; fovAdd = Math.abs(nf) < 0.01 ? 0 : nf; camera.updateProjectionMatrix(); }
    lastFov = camera.fov;
  }

  // ---------------------------------------------------------------- API
  return {
    update(dt, time) {
      dt = Math.min(dt, 0.1); clock += dt;
      const tr = train(); if (!tr?.head) return;
      if (!stations) init();
      const driving = player.mode === 'cab';
      updateRings(dt, time, tr, driving);
      updateCombo(dt);
      // poussée : distance en plus dans le sens de marche (au-delà de la vitesse max, le temps d'un souffle)
      if (boost > 0) { if (driving && Math.abs(tr.speed) > 1 && !tr.turning) tr.advance(Math.sign(tr.speed) * boost * dt); boost = Math.max(0, boost - dt * 3); }
      updateJobs(dt, tr, driving);
      updateGold(dt, time, tr, driving);
      updateHud(dt, tr, driving);
      updateFeel(dt, tr, driving);
    },
    // cible pour la boussole : livraison en cours, sinon wagon d'or
    // à pied : rien (la boussole revient à l'objectif de la quête)
    target() { if (player.mode !== 'cab') return null; return job ? job.to.pos : (gold?.pos || null); },
    // debug / tests
    get state() { return { rings: rings.length, ringsLeft: rings.filter(r => r.gone <= 0).length, combo, pending, boost, job, gold, stations: stations?.length }; },
    rings: () => rings, stations: () => stations, spawnGold: () => spawnGold(train()), collect,
  };
}
