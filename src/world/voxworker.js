// Worker : voxélise le décor (collision « géométrie réelle ») hors du thread de rendu.
// Reçoit { geos, zones: [[job…], …], terrain } ; renvoie une table compacte par zone, dans l'ordre (Moyeu d'abord).
import { ColumnBuilder, compact, gridHeight } from './voxcore.js';

self.onmessage = (ev) => {
  const { geos, zones, terrain } = ev.data;
  const groundY = terrain ? (x, z) => gridHeight(terrain, x, z) : null;
  const t0 = performance.now();
  zones.forEach((jobs, zi) => {
    const B = new ColumnBuilder(groundY);
    for (const j of jobs) {
      const G = geos[j.g];
      try { if (j.k === 'm') B.mesh(G, j.m); else B.inst(G, j.m, j.few, j.fill); } catch (e) { console.warn('VOX job', e); }
    }
    const H = compact(B.cols); B.cols.clear();
    self.postMessage({ zone: zi, H, meshes: B.meshes, points: B.points, ms: Math.round(performance.now() - t0) }, [H.keys.buffer, H.start.buffer, H.cnt.buffer, H.data.buffer]);
  });
  self.postMessage({ done: true, ms: Math.round(performance.now() - t0) });
};
