// Everything the agent says about one address, in plain words. Only facts it has seen.
import {GAMBLE, SALE} from './clues.js';
const M = ['January','February','March','April','May','June','July','August','September','October','November','December'];
// A name nobody owns is never shown in public: it would be a shopping list. The full name is only for the approving analyst.
export const shown = o => o.verdict === 'open' && !o.masked ? '•'.repeat(10) + o.domain.slice(o.domain.lastIndexOf('.')) : o.domain;
export const hide = (o, t) => o.verdict === 'open' && !o.masked ? t.replaceAll(o.links[0].url, '[hidden in this public demo]').replaceAll(o.domain, shown(o)) : t;
export const date = s => s ? `${+s.slice(8, 10)} ${M[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}` : '';
const hits = t => (String(t || '').match(GAMBLE) || []).length;
export const LABEL = {fine: 'Same owner', taken: 'Changed hands', open: 'Nobody owns it', dead: 'Does not load', ask: 'You decide', later: 'Lower risk, not opened', unread: 'Could not be opened', wait: 'Waiting'};
export function reasons(o) {
  if (o.say) return o.person ? [...o.say, o.person === 'same' ? 'A person said it is still the same site.' : 'A person said it is a different site.'] : o.say;
  const R = [], r = o.reg || {}, n = o.now, b = o.old;
  if (o.verdict === 'open') { R.push('The registry has no record of this name and it has no name servers. Anyone could register it.', 'The name is hidden here on purpose. Only the approving analyst would see it.'); return R; }
  if (r.reg && o.seen) R.push(r.reg > o.seen ? (o.seenFrom === 'archive' ? `A site was already here on ${date(o.seen)}, but the name was registered on ${date(r.reg)}.` : `The name was registered on ${date(r.reg)}, after the link was last read on ${date(o.seen)}.`) : `Registered on ${date(r.reg)}, before the link was last read.`);
  else if (r.reg) R.push(`Registered on ${date(r.reg)}.`); else R.push('The registry gave no date for this name.');
  if (o.rank) R.push(`It is one of the 50,000 most visited sites (number ${o.rank.toLocaleString('en')}).`);
  if (n) { if (o.verdict === 'dead') R.push('The page does not load today. An ordinary link checker finds this too.'); else if (n.code === 403) R.push('The site refused to be read, so today’s page is unknown.'); else { const h = hits(n.title + ' ' + n.text); if (h > 2) R.push(`Today’s page uses gambling words ${h} times.`); if (SALE.test(n.title + ' ' + n.text)) R.push('Today’s page offers the name for sale.'); if (n.to && !n.to.toLowerCase().includes(o.domain)) R.push('The address now sends visitors to a different site.'); } }
  if (b?.when && !hits(b.title + ' ' + b.text) && hits(n?.title + ' ' + n?.text) > 2) R.push(`In ${b.when.slice(0, 4)} the page had no gambling words.`); else if (b?.none) R.push('The archive we use has no copy from 2019.'); else if (b?.failed) R.push('The archive did not answer.');
  if (o.why === 'budget') R.push('The agent opens the most doubtful names first. It ran out of reads before this one.');
  if (o.why === 'unread') R.push('No archive or reading service could show today’s page.');
  if (o.marked) R.push('Wikipedia’s editors had marked this link as taken over. The agent was not told.');
  if (o.person) R.push(o.person === 'same' ? 'A person said it is still the same site.' : 'A person said it is a different site.');
  return R;
}
const fix = (o, l) => { if (o.masked) return l.url; const s = (l.seen || o.seen || '').replace(/-/g, ''); return l.archive || `https://web.archive.org/web/${s || '2019'}/${l.url}`; };
export function notice(o, page) {
  const l = o.links[0], open = o.verdict === 'open', url = l.url, copy = fix(o, l);
  return {en: open ? `Subject: A link on your page points to a name nobody owns

Page: ${page}
Link: ${url}

The name ${o.domain} is no longer registered. Anyone could register it and receive your visitors.

What we suggest:
1. Remove the link, or point it to an archived copy, after checking it: ${copy}
2. If the name belonged to a partner of yours, tell them today. They may still be able to register it again.

We checked public records only. Please check the link yourself before you change it.` : `Subject: A link on your page now leads to a different owner

Page: ${page}
Link: ${url}

${reasons(o).join('\n')}

What we suggest:
1. Remove the link, or point it to an archived copy, after checking it: ${copy}
2. If the organisation has a new address, use that instead.

We checked public records only. Please check the link yourself before you change it.`,
  ar: open ? `الموضوع: رابط في صفحتكم يشير إلى اسم نطاق لا يملكه أحد

الصفحة: ${page}
الرابط: ${url}

اسم النطاق ${o.domain} غير مسجّل حالياً، ويمكن لأي شخص تسجيله واستقبال زوّار صفحتكم.

نقترح ما يلي:
1. حذف الرابط أو توجيهه إلى نسخة مؤرشفة بعد التحقق منها: ${copy}
2. إذا كان الاسم يعود إلى أحد شركائكم فأبلغوه اليوم، فقد يتمكن من تسجيله من جديد.

اعتمدنا على سجلات عامة فقط. يرجى التحقق من الرابط قبل تعديله.` : `الموضوع: رابط في صفحتكم أصبح يقود إلى مالك مختلف

الصفحة: ${page}
الرابط: ${url}

يبدو أن اسم النطاق ${o.domain} انتقل إلى مالك آخر ولم يعد الموقع الذي قصدتموه.
${arabic(o).join('\n')}

نقترح ما يلي:
1. حذف الرابط أو توجيهه إلى نسخة مؤرشفة بعد التحقق منها: ${copy}
2. إذا كان للجهة عنوان جديد فاستخدموه بدلاً منه.

اعتمدنا على سجلات عامة فقط. يرجى التحقق من الرابط قبل تعديله.`};
}

const AM = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'], ad = s => `${+s.slice(8, 10)} ${AM[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}`;
// The same facts in Arabic, from the same record.
export function arabic(o) {
  const E = reasons(o).join(' '), R = [], r = o.reg || {}, h = E.match(/gambling words (\d+) times/);
  if (r.reg) R.push(o.seen && r.reg > o.seen ? `سُجّل الاسم في ${ad(r.reg)}، أي بعد آخر قراءة للرابط في ${ad(o.seen)}.` : `تاريخ تسجيل الاسم: ${ad(r.reg)}.`);
  if (h) R.push(`تتكرر كلمات القمار في الصفحة الحالية ${h[1]} مرة.`); if (/offers the name for sale/.test(E)) R.push('الصفحة الحالية تعرض الاسم للبيع.'); if (/different site\.$|sends visitors to a different site/.test(E)) R.push('العنوان يحوّل الزوّار الآن إلى موقع آخر.'); if (/refused to be read/.test(E)) R.push('رفض الموقع القراءة، لذلك لا نعرف محتوى صفحته الحالية.');
  return R;
}
// What the agent did, look by look, with its doubt after each and why it went on or stopped.
const LOOK = {1: 'Asked the public registry who holds the name', 2: 'Opened the page as it is now', 3: 'Compared it with the 2019 copy'};
const THEN = {today: 'Not sure. Next: open the page.', before: 'Still not sure. Next: find the old page.', fine: 'Low doubt. Stop.', taken: 'High doubt, with evidence. Stop, and ask a person to approve.', ask: 'Neither high nor low. Stop, and ask a person.', open: 'No record and no name servers. Stop.', dead: 'The page does not load. Stop.'};
export function trace(o) {
  const T = (o.trace || []).map(t => ({look: LOOK[t.stage], p: t.next === 'open' ? null : t.p, then: t.stage === 1 && t.next === 'today' && t.p >= 60 ? 'High doubt, but a record alone is not proof. Next: open the page.' : THEN[t.next] || ''}));
  if (T.length && o.why === 'budget') T.at(-1).then = 'Some doubt, but other names are more doubtful. No reads were left for it.';
  if (T.length && o.why === 'unread') T.at(-1).then = o.verdict === 'ask' ? 'Tried to open the page and could not. The name is newer than the link, so ask a person.' : 'Tried to open the page and could not. Say so.';
  return T;
}
export const mail = t => `mailto:?subject=${encodeURIComponent(t.split('\n')[0].replace(/^Subject: /, ''))}&body=${encodeURIComponent(t.split('\n').slice(2).join('\n').slice(0, 1700))}`;
export const citation = o => { const l = o.links[0], c = l.archive ? `|archive-url=${l.archive} ` : '|archive-url= '; return `{{cite web |url=${l.url} |title=${l.title || ''} ${l.seen ? `|access-date=${l.seen} ` : ''}${c}|url-status=usurped}}`; };
// A judged gambling site is described, never advertised: its own title is not shown.
export const nowTitle = o => o.verdict === 'taken' && hits((o.now?.title || '') + ' ' + (o.now?.text || '')) > 0 || (o.verdict === 'taken' && /slot|casino|gaming online/i.test(o.now?.title || '')) ? 'A gambling site. Its name is hidden here.' : o.now?.title;
