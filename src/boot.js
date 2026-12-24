// Point d'entrée de la page : l'écran titre s'affiche tout de suite, puis le jeu (plusieurs secondes de calcul) se charge.
import '@fontsource/rye/latin-400.css';
import '@fontsource/chakra-petch/latin-400.css';
import '@fontsource/chakra-petch/latin-600.css';
import '@fontsource/chakra-petch/latin-700.css';
import { applyI18n, t } from './i18n.js';
applyI18n(document);
const play = document.getElementById('play-solo'); play.textContent = t('title.load');
const load = () => import('./main.js').then(() => { play.textContent = t('title.play'); document.body.classList.remove('loading'); }, e => {
  console.error(e); play.textContent = t('title.fail');
  const p = document.querySelector('#title .tag'); p.textContent = t(/webgl/i.test(e.message) ? 'title.noGpu' : 'title.error', { e: e.message });
});
// main.js occupe la page et la carte graphique plusieurs secondes : on attend que l'écran titre soit vraiment à l'écran
let started = false; const once = () => { if (!started) { started = true; load(); } };
new PerformanceObserver(once).observe({ type: 'paint', buffered: true }); setTimeout(once, 3000);   // fenêtre cachée : pas d'image, on charge quand même
