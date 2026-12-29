// Collects the outside addresses on one public page. Wikipedia articles also tell when somebody last read each link.
import {nameOf} from './names.js';
import {get, todayByReader} from './look.js';
const SKIP = /(^|\.)(wikipedia|wikimedia|wikidata|wiktionary|mediawiki|archive|google|doi|facebook|twitter|x|youtube|instagram|linkedin|worldcat|handle)\.(org|com|net)$|^archive\.(is|today|ph)$|^web\.archive\.org$/;
const MON = 'january february march april may june july august september october november december'.split(' ');
export function day(s) { s = String(s || '').replace(/<!--[\s\S]*?-->|\{\{[\s\S]*?\}\}/g, '').trim().toLowerCase(); let m; const two = n => String(n).padStart(2, '0'), mo = w => MON.findIndex(x => x.startsWith(w.slice(0, 3))) + 1; if ((m = s.match(/^(\d{4})-(\d\d)-(\d\d)$/))) return s; if ((m = s.match(/^(\d{1,2}) ([a-z]{3,9})\.? (\d{4})$/)) && mo(m[2])) return `${m[3]}-${two(mo(m[2]))}-${two(m[1])}`; if ((m = s.match(/^([a-z]{3,9})\.? (\d{1,2}), (\d{4})$/)) && mo(m[1])) return `${m[3]}-${two(mo(m[1]))}-${two(m[2])}`; if ((m = s.match(/^([a-z]{3,9})\.? (\d{4})$/)) && mo(m[1])) return `${m[2]}-${two(mo(m[1]))}-01`; if (/^\d{4}$/.test(s)) return s + '-01-01'; return null; }
export function citations(w) {
  const out = []; for (const m of w.matchAll(/\{\{\s*cit[ea][^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*\}\}/gi)) {
    const f = {}; for (const x of m[0].slice(2, -2).split(/\|(?![^[\]]*\]\])/).slice(1)) { const i = x.indexOf('='); if (i > 0) f[x.slice(0, i).trim().toLowerCase()] = x.slice(i + 1).trim(); }
    const url = f.url || '', domain = nameOf(url); if (!/^https?:/i.test(url) || !domain || SKIP.test(domain)) continue;
    const a = (f['archive-url'] || f.archiveurl || '').match(/\/(\d{4})(\d\d)(\d\d)\d*/), mark = (f['url-status'] || '').toLowerCase();
    out.push({domain, url, title: (f.title || '').replace(/\[\[(?:[^\]|]*\|)?|\]\]|''+/g, '').slice(0, 160), seen: day(f['access-date'] || f.accessdate) || (a ? `${a[1]}-${a[2]}-${a[3]}` : null), pub: day(f.date || f.year), mark, archive: f['archive-url'] || f.archiveurl || null});
  } return out;
}
// One entry per name, oldest reading first, because old links are where names change hands.
export function group(L) { const M = new Map(); for (const c of L) { const o = M.get(c.domain) || M.set(c.domain, {domain: c.domain, title: '', seen: null, links: []}).get(c.domain); o.links.push(c); if (c.mark === 'usurped') o.marked = true; if (o.links.length < 5) o.title = (o.title + ' ' + (c.title || '')).trim(); const s = c.seen; if (s && (!o.seen || s < o.seen)) o.seen = s; } for (const o of M.values()) if (!o.seen) o.seen = o.links.map(l => l.pub).filter(Boolean).sort().at(-1) || null; return [...M.values()].sort((a, b) => (a.seen || '9') < (b.seen || '9') ? -1 : 1); }
export async function collect(input) {
  let url = input.trim(); if (!/^https?:\/\//i.test(url)) url = 'https://' + url; const own = nameOf(url); if (!own) throw Error('That does not look like a public web address.');
  const m = url.match(/^https?:\/\/([a-z-]+)(?:\.m)?\.wikipedia\.org\/wiki\/([^?#]+)/i);
  if (m) { const j = await (await get(`https://${m[1]}.wikipedia.org/w/api.php?origin=*&format=json&action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&titles=${m[2]}`)).json(), p = Object.values(j.query?.pages || {})[0]; if (!p?.revisions) throw Error('Wikipedia has no article at that address.'); return {title: p.title, kind: 'wikipedia', url, names: group(citations(p.revisions[0].slots.main['*']).filter(c => c.mark !== 'dead' && c.mark !== 'unfit'))}; }
  const r = await todayByReader(url); if (r.code !== 200 || !r.raw) throw Error(r.code === 'busy' ? 'The free service that reads ordinary pages is busy. Wikipedia articles do not need it, and the saved runs always open.' : 'That page could not be read.');
  const L = []; for (const x of r.raw.matchAll(/\[((?:[^\[\]]|\[[^\]]*\])*)\]\((https?:\/\/[^)\s]+)/g)) { const d = nameOf(x[2]); if (d && d !== own && !SKIP.test(d)) L.push({domain: d, url: x[2], title: x[1].replace(/!?\[|\]|\([^)]*\)/g, ' ').trim().slice(0, 120), seen: null}); }
  return {title: r.title || url, kind: 'page', url, names: group(L)};
}
