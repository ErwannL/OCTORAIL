import { t } from '../i18n.js';
const yn = v => t(v ? 'diag.yes' : 'diag.no');
// Panneau de diagnostic (F3) : d'où vient le lag ? PC (GPU/CPU), navigateur (accélération matérielle), ou le jeu.
// Tout reste dans le navigateur : rien n'est envoyé nulle part. Bouton « Copier le rapport » pour le partager.
export function gpuInfo(renderer) {
  const gl = renderer.getContext(); let vendor = '?', gpu = '?';
  try { const ext = gl.getExtension('WEBGL_debug_renderer_info'); if (ext) { vendor = gl.getParameter(ext.UNMASKED_VENDOR_WEBGL); gpu = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL); } else { vendor = gl.getParameter(gl.VENDOR); gpu = gl.getParameter(gl.RENDERER); } } catch {}
  const software = /swiftshader|llvmpipe|softpipe|basic render|microsoft basic|software/i.test(gpu);
  const integrated = /intel|uhd|iris|hd graphics|vega \d+ graphics|radeon\(tm\) graphics|mali|adreno|apple m/i.test(gpu) && !software;
  return { vendor, gpu, software, integrated, webgl2: renderer.capabilities.isWebGL2, maxTex: renderer.capabilities.maxTextureSize };
}

export function createDiag(renderer, extra) {
  const el = document.createElement('div'); el.id = 'diag'; el.className = 'hidden';
  el.style.cssText = 'position:fixed;left:8px;top:64px;z-index:50;background:rgba(10,10,12,.82);color:#e8f0e0;font:12px/1.45 ui-monospace,Consolas,monospace;padding:10px 12px;border-radius:8px;border:1px solid #c8a25a;max-width:min(520px,94vw);pointer-events:auto;white-space:pre-wrap';
  document.body.appendChild(el);
  const G = gpuInfo(renderer);
  const frames = [], renders = []; let last = performance.now(), longTasks = 0, hidden = 0;
  try { new PerformanceObserver(l => { longTasks += l.getEntries().length; }).observe({ type: 'longtask', buffered: false }); } catch {}
  document.addEventListener('visibilitychange', () => { if (document.hidden) hidden++; });
  const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
  const api = {
    gpu: G,
    frame() { const now = performance.now(); frames.push(now - last); last = now; if (frames.length > 240) frames.shift(); },
    renderTime(ms) { renders.push(ms); if (renders.length > 240) renders.shift(); },
    stats() {
      const avg = frames.reduce((a, b) => a + b, 0) / (frames.length || 1), r = renders.reduce((a, b) => a + b, 0) / (renders.length || 1), info = renderer.info;
      return { fps: 1000 / avg, avg, p95: pct(frames, 0.95), worst: Math.max(0, ...frames), render: r, calls: info.render.calls, tris: info.render.triangles, geos: info.memory.geometries, texs: info.memory.textures, longTasks };
    },
    // verdict lisible : qu'est-ce qui limite ?
    verdict(s, x) {
      const v = [];
      if (G.software && /basic render/i.test(G.gpu)) v.push(t('diag.basic'));
      else if (G.software) v.push(t('diag.software', { gpu: G.gpu }));
      else if (G.integrated) v.push(t('diag.integrated', { gpu: G.gpu }));
      if (s.fps < 30 && s.render > s.avg * 0.6) v.push(t('diag.gpuBound'));
      else if (s.fps < 30) v.push(t('diag.cpuBound'));
      if (s.worst > 200) v.push(t('diag.stutter', { ms: s.worst.toFixed(0) }));
      if (x.pr * x.w * x.h > 3.5e6 && s.fps < 45) v.push(t('diag.hires', { w: Math.round(x.w * x.pr), h: Math.round(x.h * x.pr) }));
      if (!v.length) v.push(t('diag.ok'));
      return v;
    },
    report() {
      const s = api.stats(), x = extra();
      const ua = navigator.userAgent, br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '?';
      const lines = [
        `OCTORAIL — diagnostic (${new Date().toLocaleString()})`,
        t('diag.l1', { fps: s.fps.toFixed(0), avg: s.avg.toFixed(1), p95: s.p95.toFixed(1), worst: s.worst.toFixed(0) }),
        t('diag.l2', { r: s.render.toFixed(1), calls: s.calls, tris: (s.tris / 1e6).toFixed(2) }),
        t('diag.l3', { geos: s.geos, texs: s.texs, lt: s.longTasks }),
        t('diag.l4', { q: x.quality, rw: Math.round(x.w * x.pr), rh: Math.round(x.h * x.pr), pr: x.pr.toFixed(2), w: x.w, h: x.h, dpr: devicePixelRatio }),
        t('diag.l5', { sh: yn(x.shadows), bl: yn(x.bloom), po: yn(x.post) }),
        t('diag.l6', { gpu: G.gpu, vendor: G.vendor, gl2: yn(G.webgl2) }),
        t('diag.l7', { br, plat: navigator.platform || '', cores: navigator.hardwareConcurrency || '?', ram: navigator.deviceMemory ? t('diag.ram', { n: navigator.deviceMemory }) : 'RAM ?' }),
        t('diag.l8', { players: x.players, pos: x.pos }),
        '', ...api.verdict(s, x),
      ];
      return lines.join('\n');
    },
    toggle(on = el.classList.contains('hidden')) { el.classList.toggle('hidden', !on); if (on) api.refresh(); },
    get open() { return !el.classList.contains('hidden'); },
    refresh() {
      if (!api.open) return;
      el.innerHTML = ''; const pre = document.createElement('div'); pre.textContent = api.report(); el.appendChild(pre);
      const b = document.createElement('button'); b.textContent = t('diag.copy'); b.style.cssText = 'margin-top:8px;cursor:pointer';
      b.onclick = () => { navigator.clipboard?.writeText(api.report()).then(() => { b.textContent = t('diag.copied'); }, () => { b.textContent = t('diag.copyFail'); }); };
      el.appendChild(b);
      const h = document.createElement('div'); h.style.opacity = '.6'; h.textContent = t('diag.foot'); el.appendChild(h);
    },
  };
  return api;
}
