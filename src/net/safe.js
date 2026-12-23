// Tout ce qui vient d'un autre joueur (ou d'une sauvegarde reçue de lui) passe par ici avant d'entrer dans le jeu.
const KEYS_NO = new Set(['__proto__', 'constructor', 'prototype']);

// copie bornée : textes courts sans caractères de balise, nombres finis, listes et profondeur limitées
export function clean(v, depth = 0) {
  if (typeof v === 'string') return v.slice(0, 400).replace(/[<>"`]/g, '');
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'boolean' || v === null) return v;
  if (typeof v !== 'object' || depth > 8) return null;
  if (Array.isArray(v)) return v.slice(0, 4000).map(x => clean(x, depth + 1));
  const o = {};
  for (const k of Object.keys(v).slice(0, 1000)) if (!KEYS_NO.has(k) && !/[<>"`]/.test(k)) o[k] = clean(v[k], depth + 1);
  return o;
}
// texte libre (nom de joueur…) à placer dans du HTML
export const esc = s => String(s ?? '').replace(/[&<>"'`]/g, c => '&#' + c.charCodeAt(0) + ';');
export const safeName = s => (typeof s === 'string' ? s.trim().slice(0, 14) : '') || '…';
export const safeColor = c => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c) ? c : '#e0703a';
const num = (v, d = 0) => Number.isFinite(v) ? v : d;

// état d'un joueur distant (10/s) : null s'il est inutilisable
export function safeState(s) {
  if (!s || typeof s !== 'object' || !Array.isArray(s.p) || s.p.length !== 3 || !s.p.every(n => Number.isFinite(n) && Math.abs(n) < 1e5)) return null;
  const st = s.st && typeof s.st === 'object' ? s.st : {};
  return { ...s, ry: num(s.ry), m: ['cab', 'ride'].includes(s.m) ? s.m : 'foot',
    st: { o2: num(st.o2), tp: num(st.tp), d: num(st.d), b: num(st.b), h: !!st.h, w: typeof st.w === 'string' ? st.w.slice(0, 40) : '' } };
}

// progression du salon : ajoutée à la nôtre, sans changer la nature d'un champ connu (liste, objet, nombre, texte)
export function mergeShared(S, shared, base) {
  if (!shared || typeof shared !== 'object' || Array.isArray(shared)) return S;
  const out = { ...S };
  for (const k of Object.keys(shared)) {
    const v = shared[k], ref = base[k];
    if (ref !== undefined && ref !== null && (v === null || typeof v !== typeof ref || Array.isArray(v) !== Array.isArray(ref))) continue;
    out[k] = v;
  }
  return out;
}
