// Turns what the agent has seen about one address into numbers. The same code runs in the tests, the weekly watch and the live page.
export const GAMBLE = /\bslots?\b|togel|\bjudi\b|casino|kasino|\bbets?\b|betting|sportsbook|poker|roulette|jackpot|gacor|\bsitus\b|\bbandar\b|\btoto\b|lottery|كازينو|قمار|مراهنات|แทงบอล|บาคาร่า|สล็อต|เว็บพนัน|เว็บบอล|cá cược|nhà cái|賭場|博彩|娱乐城|カジノ|카지노|바카라|토토/giu;
export const ADULT = /\bporn|escort|\bsex\b|viagra|cialis|payday loan/gi;
export const SALE = /(domain|website|name)[^.]{0,40}(for sale|is available)|buy this (domain|name)|make an offer|hugedomains|dan\.com|afternic|sedo(parking)?|expireddomains|forsale|domain (has )?expired|parked (free|domain)|this domain is registered/i;
const PARK = /sedo|parkingcrew|bodis|dan\.com|afternic|above\.com|hugedomains|namebright|dnsowl|expired|parklogic/i;
const STOP = new Set('the and for with www com org net home page official site website welcome from your you our all are this that not menu search contact about more news'.split(' '));
export const bag = t => new Set((String(t || '').toLowerCase().match(/[\p{L}]{3,}/gu) || []).filter(w => !STOP.has(w)));
const count = (re, t) => (String(t || '').match(re) || []).length;
const share = (a, b) => { if (!a.size || !b.size) return -1; let n = 0; for (const w of a) if (b.has(w)) n++; return n / Math.min(a.size, b.size); };
const year = s => s ? +s.slice(0, 4) + (+s.slice(5, 7) || 1) / 12 : 0;
const script = t => { const s = String(t || ''); const n = r => (s.match(r) || []).length, a = [n(/[a-z\u00c0-\u024f]/gi), n(/[\u0600-\u06ff]/g), n(/[\u0400-\u04ff]/g), n(/[\u0e00-\u0e7f]/g), n(/[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/g)], m = Math.max(...a); return m < 20 ? -1 : a.indexOf(m); };
const flat = t => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
// Step 1: the link itself, the public registration record and whether the name is among the 50,000 most visited (Tranco list).
export function owner(o) { const r = o.reg || {}, y = year(r.reg), s = year(o.seen); return [y && s ? y - s : -99, y, s, +(r.s === 'free'), +(r.s === 'ok'), (r.ns || []).length, +(r.ns || []).some(n => PARK.test(n)), o.domain.length, count(/\d/g, o.domain), count(/-/g, o.domain), o.rank ? Math.log10(o.rank) : 6]; }
// Step 2: what the address shows today.
export function today(o) { const p = o.now || {}, t = (p.title || '') + ' ' + (p.text || ''), words = Math.max(1, t.split(/\s+/).length), name = flat(o.domain.split('.')[0]).slice(0, 14), g = count(GAMBLE, t); return [+(p.code === 200), +(p.code === 403), +(typeof p.code === 'string'), Math.min(g, 60), g / words * 100, count(GAMBLE, p.title), count(ADULT, t), +SALE.test(t + ' ' + (p.to || '')), +!!(p.to && !p.to.toLowerCase().includes(o.domain)), Math.min(words, 600), share(bag(o.title), bag(t)), share(bag(o.title), bag(p.title)), t.trim() ? +flat(t).includes(name) : -1, script(t), +/^(id|th|vi|ko|ja|zh|tr)/i.test(p.lang || '')]; }
// Step 3: what it used to be, from a public web archive.
export function before(o) { const b = o.old, p = o.now || {}; if (!b || !(b.text || b.title)) return [0, -1, -1, -1, -1, 0, -1]; const T = (b.title || '') + ' ' + (b.text || ''), N = (p.title || '') + ' ' + (p.text || ''), sb = script(T), sn = script(N); return [1, share(bag(T), bag(N)), share(bag(b.title), bag(p.title)), share(bag(o.title), bag(T)), sb < 0 || sn < 0 ? -1 : +(sb === sn), Math.min(count(GAMBLE, T), 60), b.lang && p.lang ? +(b.lang.slice(0, 2).toLowerCase() === p.lang.slice(0, 2).toLowerCase()) : -1]; }
export const LOOKS = [owner, today, before];
export const clues = (o, n) => LOOKS.slice(0, n).flatMap(f => f(o));
