// The agent's eyes. Each function takes one look at one address and says what it saw. Nothing here changes anything anywhere.
import {ending, askable, nameOf} from './names.js';
const wait = ms => new Promise(r => setTimeout(r, ms));
export async function get(url, opt = {}, ms = 20000) { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { return await fetch(url, {...opt, signal: c.signal}); } finally { clearTimeout(t); } }
// Look 1: the public registration record (RDAP). "free" is only said when the registry has no record AND the name has no name servers.
export async function registry(d, services) {
  const base = services[ending(d)]; if (!base || !askable(d)) return {s: 'none'};
  for (let k = 0; k < 2; k++) {
    try {
      const r = await get(base.replace(/\/$/, '') + '/domain/' + d, {headers: {accept: 'application/rdap+json'}}, 15000);
      if (r.status === 404) return {s: await servers(d) === 0 ? 'free' : '?'};
      if (r.ok) { const j = await r.json(), e = Object.fromEntries((j.events || []).map(x => [x.eventAction, (x.eventDate || '').slice(0, 10)])); return {s: 'ok', reg: e.registration || null, ends: e.expiration || null, ns: (j.nameservers || []).map(n => (n.ldhName || '').toLowerCase()).slice(0, 3), status: j.status || []}; }
    } catch (e) { if (e instanceof TypeError) return {s: 'none'}; } // this registry does not answer web pages
    await wait(900);
  }
  return {s: '?'};
}
// How many name servers answer for it. null when the lookup itself failed.
export async function servers(d) { try { const j = await (await get(`https://dns.google/resolve?name=${encodeURIComponent(d)}&type=NS`, {}, 9000)).json(); return j.Status === 3 ? 0 : (j.Answer || []).filter(a => a.type === 2).length || (j.Status === 0 ? -1 : null); } catch { return null; } }
const strip = h => h.replace(/<(script|style)\b[\s\S]*?<\/\1>|<[^>]+>/gi, ' ').replace(/&(?:nbsp|#160);/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
export function readHtml(h) { const t = h.match(/<title[^>]*>([\s\S]*?)<\/title>/i), l = h.match(/<html[^>]*\blang=["']?([a-zA-Z-]+)/i); return {title: t ? strip(t[1]).slice(0, 160) : '', lang: l ? l[1] : '', text: strip(h.slice(0, 250000)).slice(0, 3000)}; }
// Look 2: what the address shows today. A browser cannot read other sites, so a public reading service (r.jina.ai) opens the page as a visitor would.
// A page that only says "prove you are human" is not the site's own page.
export const wall = t => /^(just a moment|one moment,? please|attention required|access denied|checking your browser|please wait|verify(ing)? you are human|are you a robot|security check|403\b|forbidden|robot or human)/i.test(String(t || '').trim());
export async function todayByReader(url) {
  try {
    const r = await get('https://r.jina.ai/' + url, {headers: {accept: 'application/json', 'x-timeout': '15'}}, 32000); if (r.status === 429 || r.status === 401 || r.status === 402) return {code: 'busy'};
    const j = await r.json(), x = j.data; if (!x) return {code: 'no answer'};
    const w = String(x.warning || ''), m = w.match(/returned error (\d+)/), text = String(x.content || '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1 ').replace(/[#*_>|`]+/g, ' ').replace(/\s+/g, ' ').trim();
    // Only 404 and 410 mean the page is gone. Any other error means the site refused this reader.
    const code = !m ? (wall(x.title) ? 403 : 200) : m[1] === '404' || m[1] === '410' ? +m[1] : 403;
    return {code, to: x.url || url, title: String(x.title || '').slice(0, 160), lang: x.metadata?.lang || '', text: text.slice(0, 3000), links: x.links, raw: x.content};
  } catch { return {code: 'no answer'}; }
}
// Today's real page, opened in a real browser by a public service (microlink.io). It allows only a handful of reads a day, so they go to the most doubtful names.
export async function realPage(d) {
  try {
    const r = await get(`https://api.microlink.io/?url=${encodeURIComponent('http://' + d + '/')}&data.text.selector=body&data.text.attr=text`, {}, 30000); if (r.status === 429) return {code: 'busy'};
    const j = await r.json(), x = j.data; if (j.status !== 'success' || !x) return {code: 'no answer'}; const c = j.statusCode;
    return {code: c === 404 || c === 410 ? c : c === 200 && !wall(x.title) ? 200 : 403, to: x.url, title: String(x.title || '').slice(0, 160), lang: x.lang || '', text: String(x.text || '').replace(/\s+/g, ' ').slice(0, 3000)};
  } catch { return {code: 'no answer'}; }
}
// Tries each way of seeing the page in turn and keeps the first real answer.
export function eyesToday(crawls) { const real = politeReader(5, 300, realPage), late = politeReader(); return async o => { for (const f of [() => real(o.domain), () => newest(o.domain, crawls), () => late('http://' + o.domain + '/')]) { const x = await f(); if (x && x.code !== 'busy' && x.code !== 'no answer') return x; } return {code: 'no answer'}; }; }
// The reading service is shared and free, so the live page asks it only for names no crawl knows: a few per run, one at a time, and it stops at the first refusal.
export function politeReader(max = 10, gap = 3500, read = todayByReader) { let left = max, line = Promise.resolve(); return url => line = line.then(async () => { if (left <= 0) return {code: 'no answer'}; left--; const x = await read(url); if (x.code === 'busy') left = 0; if (left) await wait(gap); return x; }); }
// Look 3: what it used to be. Reads three small pieces of a 2019 crawl by Common Crawl.
const CC = 'https://data.commoncrawl.org/';
// One refusal from the archive closes it for the rest of the visit. It is a free public service.
let closed = false; export const archiveClosed = () => closed;
const range = async (p, a, n) => { if (closed) throw Error('archive closed'); const r = await get(CC + p, {headers: {Range: `bytes=${a}-${a + n - 1}`}}, 25000); if ([403, 429, 503].includes(r.status)) closed = true; if (r.status !== 206) throw Error('archive ' + r.status); return r; };
const unzip = async r => new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const utf = b => new TextDecoder().decode(b);
const last = (a, k) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; a[m] <= k ? lo = m + 1 : hi = m; } return Math.max(0, lo - 1); };
// Every capture of one name in one crawl: [key, time, record].
async function captures(d, ix) {
  const key = d.split('.').reverse().join(',') + ')/', I = `cc-index/collections/${ix.crawl}/indexes/`, i = last(ix.keys, key), a = ix.at[i], b = ix.at[i + 1] ?? ix.size;
  const L = utf(new Uint8Array(await (await range(I + 'cluster.idx', a, b - a)).arrayBuffer())).trim().split('\n').map(l => l.split('\t')), k = L[last(L.map(l => l[0]), key)], R = [];
  for (const l of utf(await unzip(await range(I + k[1], +k[2], +k[3]))).split('\n')) { if (!l.startsWith(key)) continue; const [u, ts, ...js] = l.split(' '); R.push([u, ts, JSON.parse(js.join(' '))]); }
  return {key, R: R.filter(x => !/robots\.txt$/.test(x[0]))};
}
const stamp = t => t.slice(0, 4) + '-' + t.slice(4, 6) + '-' + t.slice(6, 8), isPage = r => r.status === '200' && /html/.test(r.mime || '');
const open = async ([, ts, r]) => { const h = utf(await unzip(await range(r.filename, +r.offset, +r.length))), cut = h.indexOf('\r\n\r\n', h.indexOf('\r\n\r\n') + 4); return {when: stamp(ts), url: r.url, ...readHtml(h.slice(cut + 4))}; };
export async function oldCopy(d, ix) {
  try { const {key, R} = await captures(d, ix), P = R.filter(x => isPage(x[2])), best = P.find(x => x[0] === key) || P[0]; return best ? await open(best) : {none: true}; }
  catch (e) { return {failed: String(e.message || e).slice(0, 60)}; }
}
// Look 2 from the newest public crawl, so nobody's site is touched. Follows one redirect to another name. null when no crawl knows the name.
export async function newest(d, crawls, hops = 1) { let x = null; for (const ix of crawls) { x = await fromCrawl(d, ix, crawls, hops); if (x && x.code !== 'no answer') return x; } return x; }
async function fromCrawl(d, ix, crawls, hops) {
  try {
    const {key, R} = await captures(d, ix); if (!R.length) return null;
    const front = R.filter(x => x[0] === key).sort((a, b) => b[1].localeCompare(a[1])), best = front.find(x => isPage(x[2])) || R.find(x => isPage(x[2]));
    if (best) { const p = await open(best); return {code: wall(p.title) ? 403 : 200, to: p.url, from: 'crawl', ...p}; }
    const move = [...front, ...R].find(x => /^3/.test(x[2].status) && x[2].redirect), to = move && nameOf(new URL(move[2].redirect, move[2].url).href);
    if (to && to !== d) { const p = hops ? await newest(to, crawls, 0) : null; return p ? {...p, to: move[2].redirect, when: stamp(move[1])} : {code: 200, to: move[2].redirect, from: 'crawl', when: stamp(move[1]), title: '', lang: '', text: ''}; }
    const r = (front[0] || R[0]); if (['404', '410'].includes(r[2].status) && !front.length) return null; return ['403', '401', '429'].includes(r[2].status) || /^3/.test(r[2].status) ? {code: 403, to: r[2].url, from: 'crawl', when: stamp(r[1]), title: '', lang: '', text: ''} : {code: +r[2].status, to: r[2].url, from: 'crawl', when: stamp(r[1]), title: '', lang: '', text: ''};
  } catch (e) { return {code: 'no answer', why: String(e.message || e).slice(0, 60)}; }
}
