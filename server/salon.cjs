// Salon multijoueur (1 à 8 joueurs) : relais des messages entre les joueurs d'un même code.
// Partagé par le serveur Node, l'ancien exe autonome et l'application de bureau (tools/build-desktop.mjs le copie).
const LIMITS = {
  payload: 512 * 1024,       // taille d'un message
  sockets: 64,               // connexions ouvertes, tous salons confondus
  msgs: 100, msgsBurst: 400, // messages par seconde et par joueur (le jeu en envoie une dizaine)
  bytes: 1024 * 1024, bytesBurst: 6 * 1024 * 1024,
  lateState: 256 * 1024,     // retard d'un joueur au-delà duquel on saute les positions, vite périmées
  late: 8 * 1024 * 1024,     // retard au-delà duquel on le déconnecte
  beat: 15000,               // un joueur muet pendant deux battements est parti (PC en veille, Hamachi coupé)
};
const text = (v, d, n) => (typeof v === 'string' && v ? v : d).slice(0, n);

function createSalon({ WebSocketServer, server, originOk, log = () => {}, limits = {} }) {
  const L = { ...LIMITS, ...limits }, rooms = new Map(); let nextId = 1;
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: L.payload, verifyClient: ({ req }) => originOk(req) });
  wss.on('error', () => {});   // port pris : géré par le serveur http
  wss.on('connection', (ws, req) => {
    ws.on('error', () => {});  // trame invalide : ws ferme la connexion, le salon continue
    if (wss.clients.size > L.sockets) return ws.close(1013);
    const code = (new URL(req.url, 'http://x').searchParams.get('room') || 'public').toUpperCase().slice(0, 12);
    if (!rooms.has(code)) rooms.set(code, { players: new Map(), shared: null });
    const room = rooms.get(code);
    if (room.players.size >= 8) { ws.send(JSON.stringify({ t: 'full' })); return ws.close(); }
    const id = nextId++, used = new Set([...room.players.values()].map(p => p.slot)); let slot = 0; while (used.has(slot)) slot++;
    const me = { ws, info: null, state: null, slot }; room.players.set(id, me);
    ws.alive = true; ws.on('pong', () => { ws.alive = true; });
    const send = (o, except) => {
      const s = JSON.stringify(o);
      for (const [pid, p] of room.players) {
        if (pid === except || p.ws.readyState !== 1) continue;
        if (p.ws.bufferedAmount > L.late) { p.ws.terminate(); continue; }
        if (o.t !== 'state' || p.ws.bufferedAmount < L.lateState) p.ws.send(s);
      }
    };
    let msgs = L.msgsBurst, bytes = L.bytesBurst, last = Date.now();
    const tooFast = size => {
      const now = Date.now(), dt = (now - last) / 1000; last = now;
      msgs = Math.min(L.msgsBurst, msgs + dt * L.msgs) - 1; bytes = Math.min(L.bytesBurst, bytes + dt * L.bytes) - size;
      return msgs < 0 || bytes < 0;
    };
    const receive = raw => {
      const m = JSON.parse(raw); if (!m || typeof m !== 'object') return;
      if (m.t === 'hello') {
        const first = !me.info; me.info = { name: text(m.name, 'Passager', 14), color: text(m.color, '#e0703a', 9) };
        const others = [...room.players].filter(([pid, p]) => pid !== id && p.info).map(([pid, p]) => ({ id: pid, ...p.info, state: p.state, slot: p.slot }));
        ws.send(JSON.stringify({ t: 'welcome', id, room: code, others, shared: room.shared, slot })); send({ t: 'join', id, ...me.info, slot }, id);
        if (first) log(`+ ${me.info.name} a rejoint le salon ${code} (${room.players.size}/8)`);
      } else if (!me.info) return;   // rien avant de s'être présenté
      else if (m.t === 'state') { me.state = m.s; send({ t: 'state', id, s: m.s }, id); }
      else if (m.t === 'shared') { if (!m.shared || typeof m.shared !== 'object' || Array.isArray(m.shared)) return; room.shared = m.shared; send({ t: 'shared', shared: m.shared, from: id }, id); }
      else if (m.t === 'event') send({ t: 'event', id, e: m.e }, id);
    };
    ws.on('message', raw => { if (tooFast(raw.length)) return ws.close(1008); try { receive(raw); } catch {} });   // message illisible : ignoré
    ws.on('close', () => {
      room.players.delete(id); if (me.info) { send({ t: 'leave', id }); log(`- ${me.info.name} est parti`); }
      if (!room.players.size && rooms.get(code) === room) rooms.delete(code);
    });
  });
  const beat = setInterval(() => { for (const ws of wss.clients) { if (ws.alive === false) ws.terminate(); else { ws.alive = false; ws.ping(); } } }, L.beat);
  beat.unref(); wss.on('close', () => clearInterval(beat));
  return wss;
}
module.exports = { createSalon, LIMITS };
