// OCTORAIL — localisation FR / EN.
// Ajouter un texte : une clé dans src/i18n/fr.js (texte d'origine) ET src/i18n/en.js, puis t('ma.cle', { var })
// dans le code. Dans index.html : data-i18n="cle" (innerHTML), data-i18n-ph (placeholder), data-i18n-title (title).
import FR from './i18n/fr.js';
import EN from './i18n/en.js';

const KEY = 'octorail-lang';
function detect() {
  try { const s = localStorage.getItem(KEY); if (s === 'fr' || s === 'en') return s; } catch {}
  try { return (navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en'; } catch { return 'fr'; }
}
export let LANG = detect();
const DICT = LANG === 'en' ? EN : FR;

export function t(key, vars) {
  let s = DICT[key] ?? FR[key];
  if (s === undefined) { if (import.meta.env?.DEV) console.warn('[i18n] clé manquante', key); return key; }
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
  return s;
}
export function setLang(l) {
  if (l !== 'fr' && l !== 'en') return;
  try { localStorage.setItem(KEY, l); } catch {}
  if (l !== LANG) location.reload();
}
export function applyI18n(root = document) {
  document.documentElement.lang = LANG;
  for (const el of root.querySelectorAll('[data-i18n]')) el.innerHTML = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-ph]')) el.placeholder = t(el.dataset.i18nPh);
  for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  for (const el of root.querySelectorAll('.lang-switch [data-lang]')) {
    el.classList.toggle('on', el.dataset.lang === LANG);
    el.onclick = e => { e.preventDefault(); e.stopPropagation(); setLang(el.dataset.lang); };
  }
}
