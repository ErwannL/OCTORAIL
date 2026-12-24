// Tests de la v45 dans le vrai jeu (npm run build && node server/server.js, puis node tools/v45-test.cjs [partie…]).
// Parties : economie, trains, evenements, fin. Sans argument : toutes, l'une après l'autre. Code de sortie 1 si un test échoue.
const { chromium } = require('playwright');
const URL_ = process.env.OCTO_URL || 'http://localhost:8787/';
const GUARDS = ['BOBINE-3', 'AÉRO-9', 'PICO-2', 'VERNIER-12', 'GIVRE-5', 'CENDRE-0', 'MOUSSE-8'];
const base = { introDone: true, stage: 8, sheriff: 'home', finaleSeen: true, credits: 1000, owned: { vapeur: true, stockage: true, sac: true }, seen: [0, 1, 2, 3, 4, 5, 6, 7] };
const PARTS = {
  economie: [base, async (p, ok) => {
    const r = await p.evaluate(async () => {
      const o = __oct, P = o.player, S = () => o.S, out = {}; const press = a => { const k = { interact: 'KeyE', action: 'KeyF' }[a]; dispatchEvent(new KeyboardEvent('keydown', { code: k })); return () => dispatchEvent(new KeyboardEvent('keyup', { code: k })); };
      const wait = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms = 12000) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await wait(60); return !!f(); };
      out.places = Object.values(o.riches.sets).every(s => s.list.length >= 15);
      out.voies = Object.values(o.riches.sets).every(s => s.list.every(q => !o.net.nearest(q.x, q.z, 5)));
      // récolte au clavier : [F] maintenu pour l'ambre, [E] pour la puce
      const go = (k, i) => { const q = o.riches.sets[k].list[i]; P.pos.set(q.x + 1.2, q.y + 0.2, q.z); P.vel.set(0, 0, 0); P.oxy = 100; };
      go('ambre', 2); let up = press('action'); out.mine = await until(() => !o.riches.sets.ambre.list[2].alive); up();
      const q = o.riches.sets.seconde.list[1]; go('seconde', 1); out.grab = await until(() => { P.pos.set(q.x + 1, q.y + 0.2, q.z); if (q.alive && q.show > 0.8) press('interact')(); return !q.alive; });
      out.sac = P.bag.map(b => b.res).join();
      const c0 = S().credits; o.openShop.tab = 'ordres'; o.openShop();
      out.vente = S().credits - c0; out.reserve = JSON.stringify(S().depot); out.commandes = S().orders.length;
      const need = S().orders[0].need; S().depot = { ...S().depot, ...need }; o.openShop(); const c1 = S().credits, pay = S().orders[0].pay; document.querySelector('#shop .order button').click();
      out.commande = S().credits - c1 === pay && S().ordersDone === 1 && S().orders.length === 3;
      // sac plein : rien ne se perd
      P.bag = Array.from({ length: P.bagMax }, () => ({ icon: 'x', value: 1 })); go('cire', 3); up = press('action'); await wait(2500); up(); out.plein = o.riches.sets.cire.list[3].alive; P.bag = [];
      // forge : refusée sans ressources, puis payée
      S().depot = {}; S().credits = 5000; o.openShop.tab = 'atelier'; o.openShop.page = 0; o.openShop(); document.querySelector('#shop .item button').click(); out.refus = !S().owned.diesel && S().credits === 5000;
      S().depot = { or: 4, puce: 3, ambre: 4 }; o.openShop(); document.querySelector('#shop .item button').click();
      out.diesel = S().owned.diesel && o.train.kind === 'diesel' && S().credits === 4650 && !S().depot.or && !S().depot.puce && !o.train.wagons.some(w => w.type === 'charbon');
      S().up = { moteur: 2, soute: 1, aimant: 1, radar: 1 }; o.applyMods(); out.vmax = +o.train.vmax.toFixed(2); out.stock = o.mods.storage;
      o.ui.closePanels(); o.useLoco('vapeur'); out.retour = o.train.kind === 'vapeur' && o.train.wagons.some(w => w.type === 'charbon');
      // repousse
      S().res = { ambre: [2, 3, 4] }; o.riches.sync(); o.riches.regrow(0); out.repousse = o.riches.sets.ambre.list.every(x => x.alive);
      return out;
    });
    ok('6 gisements placés', r.places); ok('aucun gisement sur une voie', r.voies); ok('ambre minée avec [F]', r.mine); ok('seconde attrapée avec [E]', r.grab); ok('sac', r.sac === 'ambre,seconde', r.sac);
    ok('vente = 95 ◈', r.vente === 95, r.vente); ok('réserve alimentée', r.reserve === '{"ambre":1,"seconde":1}', r.reserve); ok('3 commandes', r.commandes === 3); ok('commande honorée et remplacée', r.commande);
    ok('sac plein : gisement conservé', r.plein); ok('forge refusée sans ressources', r.refus); ok('diesel forgé et mis en service', r.diesel); ok('moteur niv. 2 = 44,08 m/s', r.vmax === 44.08, r.vmax); ok('soute 24 places', r.stock === 24); ok('retour à la vapeur', r.retour); ok('repousse', r.repousse);
  }],
  trains: [{ ...base, owned: { ...base.owned, vitrine: true, dortoir: true, diesel: true, batisseur: true } }, async (p, ok) => {
    const r = await p.evaluate(() => {
      const o = __oct, T = o.train, out = {};
      for (const k of ['vapeur', 'diesel', 'batisseur']) {
        o.useLoco(k); const e = o.net.edges.filter(e => e.biome === 4).sort((a, b) => b.len - a.len)[0], id = o.net.edges.indexOf(e); T.placeFront(id, e.len * 0.5, 1); T.speed = 0; T.coal = 40; T.water = 100; T.pressure = 100; T.coalInFire = 3; T.fuel = 100;
        let top = 0, bad = 0; for (let i = 0; i < 3000; i++) { if (k === 'vapeur' && i % 60 === 0) { T.coal = 40; T.water = 100; T.shovel(); } T.update(0.03, { throttle: 1, brake: false }); top = Math.max(top, T.speed); if (!isFinite(T.head.x) || Math.abs(T.totalLength - T.routeLen()) > 0.1) bad++; }
        const v = T.speed; let n = 0; while (T.speed > 0.1 && n++ < 1000) T.update(0.03, { throttle: 0, brake: true }); T.events.length = 0;
        out[k] = { top: +top.toFixed(1), bad, stop: n < 600, v }; }
      // à sec : la loco roule encore, au ralenti
      o.useLoco('diesel'); { const e = o.net.edges.filter(e => e.biome === 4).sort((a, b) => b.len - a.len)[0]; T.placeFront(o.net.edges.indexOf(e), e.len * 0.5, 1); } T.fuel = 0; T.speed = 0; let m = 0; for (let i = 0; i < 1200; i++) { T.update(0.03, { throttle: 1 }); m = Math.max(m, T.speed); } out.sec = +m.toFixed(1); T.events.length = 0;
      // train distant : état sérialisé puis appliqué, et loco inconnue tolérée
      const st = JSON.parse(JSON.stringify(T.serialize())), R = new T.constructor(o.net, o.scene, { remote: true }); R.applyRemote(st); out.distant = R.kind; R.applyRemote({ ...st, k: 'futur' }); out.inconnu = R.kind; R.dispose();
      return out;
    });
    ok('vapeur 26 m/s', r.vapeur.top <= 26.1 && r.vapeur.top > 20 && !r.vapeur.bad, JSON.stringify(r.vapeur)); ok('diesel ~38 m/s', r.diesel.top <= 38.1 && r.diesel.top > 32 && !r.diesel.bad, JSON.stringify(r.diesel)); ok('Bâtisseurs ~55 m/s', r.batisseur.top <= 55.1 && r.batisseur.top > 45 && !r.batisseur.bad, JSON.stringify(r.batisseur));
    ok('les trois freinent', r.vapeur.stop && r.diesel.stop && r.batisseur.stop); ok('diesel à sec : ~10 m/s', r.sec > 6 && r.sec < 11, r.sec); ok('train distant diesel', r.distant === 'diesel'); ok('loco inconnue tolérée', r.inconnu === 'vapeur');
  }],
  evenements: [{ ...base, owned: { ...base.owned, diesel: true }, res: { ambre: [0, 1], or: [] } }, async (p, ok) => {
    const r = await p.evaluate(async () => {
      const o = __oct, P = o.player, E = __events, out = {}, wait = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms = 15000) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await wait(60); return !!f(); };
      const at = w => { const e = o.net.edges.filter(e => e.biome === w).sort((a, b) => b.len - a.len)[0]; o.train.placeFront(o.net.edges.indexOf(e), e.len * 0.3, 1); const h = o.train.pointAt(0, o.train.head, o.train.headT); P.mode = 'foot'; P.pos.set(h.x + 5, h.y + 1, h.z + 5); };
      at(4); await wait(300); E.trigger('meteores', 4); out.meteores = await until(() => E.shards.length > 0, 25000); const sh = E.shards[0]; if (sh) { P.pos.copy(sh.m.position); const c = o.S.credits; await until(() => { P.pos.copy(sh.m.position); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' })); return o.S.credits > c; }, 8000); out.eclat = o.S.credits - c; } E.stop();
      E.trigger('ruee', 0); out.ruee = o.riches.sets.ambre.list[0].alive; P.bag = []; at(0); o.train.storage = []; o.S.owned.stockage = false; o.riches.take('ambre', 5); out.double = P.bag[0]?.value; E.stop(); P.bag = []; o.riches.take('ambre', 6); out.simple = P.bag[0]?.value;
      E.trigger('pointe', 3); out.pointe = +(o.train.vmax / o.train.def.maxSpeed).toFixed(2); E.stop(); out.pointeFin = o.train.vmax / o.train.def.maxSpeed;
      E.trigger('gravite', 2); await until(() => E.fx.gMul < 0.4); out.grav = E.fx.gMul < 0.4; E.stop(); out.gravFin = await until(() => E.fx.gMul > 0.95);
      E.trigger('panne', 1); out.panne = await until(() => E.fx.dark > 0.6); E.stop(); out.panneFin = await until(() => E.fx.dark < 0.05);
      at(4); P.mode = 'cab'; o.train.speed = 24; const iv = setInterval(() => { o.train.speed = 24; }, 30), c2 = o.S.credits; E.trigger('fantome', 4); out.fantomeLa = await until(() => E.ghost); out.fantome = await until(() => (o.S.ghosts | 0) > 0, 45000); clearInterval(iv); out.prime = o.S.credits - c2;
      return out;
    });
    ok('météorites et éclats', r.meteores && r.eclat === 25, r.eclat); ok('ruée : repousse et double', r.ruee && r.double === 90 && r.simple === 45, r.double + '/' + r.simple); ok('heure de pointe ×1,45 puis retour', r.pointe === 1.45 && r.pointeFin === 1, r.pointe);
    ok('gravité en grève puis retour', r.grav && r.gravFin); ok('panne puis retour', r.panne && r.panneFin); ok('fantôme apparu', r.fantomeLa); ok('sillage tenu : prime', r.fantome && r.prime >= 150, r.prime);
  }],
  fin: [{ ...base, owned: { ...base.owned, diesel: true, batisseur: true }, guardians: Object.fromEntries(GUARDS.map(g => [g, 'home'])) }, async (p, ok) => {
    const obj = await p.evaluate(() => document.getElementById('obj-text').textContent); ok('objectif : neuvième voie', /neuvième voie/i.test(obj), obj);
    // par le vrai chemin : aller à l'Observatoire et appuyer sur [E]
    await p.evaluate(() => { const o = __oct; o.player.mode = 'foot'; o.player.eject = null; o.player.pos.copy(o.interactables.find(i => i.key === 'obs').pos); });
    await p.waitForTimeout(700); await p.keyboard.press('KeyE', { delay: 250 }); await p.waitForTimeout(500);
    ok('cinématique lancée par [E]', await p.evaluate(() => __oct.ninth.active));
    await p.waitForFunction(() => !__oct.ninth.active, null, { timeout: 170000 }); await p.waitForTimeout(300);
    ok('carte de fin et sauvegarde', await p.evaluate(() => !document.getElementById('endcard').classList.contains('hidden') && __oct.S.ninth === true && !__oct.cinematic));
    await p.evaluate(() => document.getElementById('end-continue').click()); const z = await p.evaluate(async () => { const a = __oct.player.pos.clone(); await new Promise(r => setTimeout(r, 400)); return isFinite(__oct.camera.position.x) && __oct.camera.position.distanceTo(__oct.player.pos) < 40 && a.y > -5; }); ok('retour au jeu', z);
  }],
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let fails = 0;
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PARTS)) {
    const [save, run] = PARTS[name], c = await b.newContext({ viewport: { width: 400, height: 240 } }), p = await c.newPage(); p.setDefaultTimeout(120000);
    const ok = (label, v, info = '') => { if (!v) fails++; console.log(`${v ? 'ok  ' : 'ÉCHEC'} [${name}] ${label}${v || info === '' ? '' : ' → ' + info}`); };
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(s => { localStorage.setItem('octorail-lang', 'fr'); if (!localStorage.getItem('octorail-save-v1')) { localStorage.setItem('octorail-save-v1', s); localStorage.setItem('octorail-settings-v2', JSON.stringify({ quality: 'bas' })); } }, JSON.stringify(save));
    await p.goto(URL_, { waitUntil: 'load' }); await p.waitForFunction(() => !document.body.classList.contains('loading'), null, { timeout: 180000 }); await p.evaluate(() => document.getElementById('play-solo').click());
    await p.waitForFunction(() => window.__oct && __oct.train && window.__octuor && window.__events && __oct.VOX.ready && __oct.riches.ready); await p.waitForTimeout(2600);
    try { await run(p, ok); } catch (e) { ok('exception', false, e.message.slice(0, 400)); }
    ok('aucune erreur JavaScript', !errs.length, errs.slice(0, 3).join(' | ')); await c.close();
  }
  await b.close(); console.log(fails ? `${fails} échec(s)` : 'Tout est bon'); process.exit(fails ? 1 : 0);
})();
