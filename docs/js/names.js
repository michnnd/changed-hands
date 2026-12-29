import {SUFFIX} from './suffixes.js';
// The part of an address somebody has to register: www.shop.example.co.uk gives example.co.uk.
export function nameOf(url) {
  let h; try { h = new URL(/^[a-z][a-z0-9+.-]*:/i.test(url) ? url : 'http://' + url).hostname.toLowerCase().replace(/\.$/, ''); } catch { return null; }
  const p = h.split('.'); if (p.length < 2 || /^[\d.]+$|:/.test(h) || p.some(x => !x)) return null;
  let n = 1; for (let i = p.length - 1; i >= 0; i--) { const s = p.slice(i).join('.'), w = '*.' + p.slice(i + 1).join('.'); if (SUFFIX.has('!' + s)) { n = p.length - i - 1; break; } if (SUFFIX.has(s) || (i < p.length - 1 && SUFFIX.has(w))) n = p.length - i; }
  return p.length > n ? p.slice(-n - 1).join('.') : null;
}
export const ending = d => d.slice(d.lastIndexOf('.') + 1);
// Endings whose registration service answers only for some levels. "Not found" there does not mean "nobody owns it".
const PARTIAL = /\.(ac|gov|nhs|police|mod|sch)\.uk$|\.(gov|edu|mil|int)$|\.(gov|edu|ac|mil)\.[a-z]{2}$/;
export const askable = d => !PARTIAL.test(d);
