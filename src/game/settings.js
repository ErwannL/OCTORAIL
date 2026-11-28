import { t } from '../i18n.js';
// Réglages joueur (persistés localement)
export const ACTIONS = [
  'forward', 'back', 'left', 'right', 'jump', 'run', 'interact', 'action', 'whistle', 'turn', 'map', 'view', 'hints', 'help', 'pause',
].map(a => [a, t('act.' + a)]);
export const DEFAULT = {
  master: 0.8, music: 0.6, sfx: 0.9, ambience: 0.7,
  quality: 'auto', fov: 62, bloom: true, shadows: true, shake: true,
  sens: 0.6, smooth: true, hints: true, fp: false, invertY: false, compass: true,
  keys: { forward: ['KeyW', 'KeyZ'], back: ['KeyS'], left: ['KeyA', 'KeyQ'], right: ['KeyD'], jump: ['Space'], run: ['ShiftLeft'], interact: ['KeyE'], action: ['KeyF'], whistle: ['KeyH'], turn: ['KeyR'], map: ['KeyM'], view: ['KeyV'], hints: ['KeyK'], help: ['KeyI'], pause: ['Escape', 'KeyP'] },
};
const KEY = 'octorail-settings-v2';
export function loadSettings() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  try { const q = localStorage.getItem('octorail-quality'); if (q && !s.quality) s.quality = q; } catch {}
  return { ...DEFAULT, ...s, keys: { ...DEFAULT.keys, ...(s.keys || {}) } };
}
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); localStorage.setItem('octorail-quality', s.quality); } catch {} }
export function keyLabel(code) {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return ({ Space: t('key.Space'), ShiftLeft: t('key.ShiftLeft'), ShiftRight: t('key.ShiftRight'), Escape: t('key.Escape'), ControlLeft: 'Ctrl', Tab: 'Tab', Enter: t('key.Enter'), ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Mouse0: t('key.Mouse0'), Mouse2: t('key.Mouse2') })[code] || code;
}
// Touche(s) réellement assignée(s) à une action, pour l'affichage (HUD, prompts, aide)
export function actionLabel(keys, act, all = false) {
  const l = (keys?.[act] || []).filter(Boolean).map(keyLabel);
  return (all ? [...new Set(l)].join('/') : l[0]) || '—';
}
