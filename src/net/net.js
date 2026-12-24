// Client réseau : WebSocket vers le serveur de salon. Repli hors-ligne silencieux.
import { clean } from './safe.js';
export class Net {
  constructor() { this.ws = null; this.id = null; this.peers = new Map(); this.handlers = {}; this.online = false; }
  on(t, f) { this.handlers[t] = f; }
  connect(room, hello, host = null) {
    return new Promise(res => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      const port = location.port === '5173' ? '8787' : location.port;
      const h = host ? (host.trim().replace(/^\w+:\/\//, '').replace(/\/.*$/, '')) : null;
      const url = h ? `ws://${h.includes(':') ? h : h + ':8787'}/ws?room=${encodeURIComponent(room)}` : `${proto}://${location.hostname}${port ? ':' + port : ''}/ws?room=${encodeURIComponent(room)}`;
      let done = false;
      try { this.ws = new WebSocket(url); } catch { return res(false); }
      const to = setTimeout(() => { if (!done) { done = true; res(false); this.ws.close(); } }, 15000); // PC lents : le message de bienvenue peut arriver tard
      this.ws.onopen = () => { this.send({ t: 'hello', ...hello }); };
      this.ws.onmessage = ev => {
        let m; try { m = clean(JSON.parse(ev.data)); } catch { return; }
        if (!m || typeof m !== 'object') return;
        if (m.t === 'welcome') { this.id = m.id; this.online = true; if (!done) { done = true; clearTimeout(to); res(m); } }
        if (Object.hasOwn(this.handlers, m.t)) this.handlers[m.t](m);
      };
      this.ws.onclose = () => { this.online = false; this.handlers.close?.(); if (!done) { done = true; res(false); } };
      this.ws.onerror = () => {};
    });
  }
  send(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
}
