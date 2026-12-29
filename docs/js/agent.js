// The agent. For every outside address it decides which look to take next, stops as soon as it is sure, and hands the doubtful ones to a person.
// It reads public records only. It never edits a page, sends a message or registers a name.
import {clues} from './clues.js';
export const forest = (m, x) => { let s = m.base; for (const t of m.trees) { let n = 0; while (t.f[n] >= 0) n = x[t.f[n]] <= t.t[n] ? t.l[n] : t.r[n]; s += t.v[n]; } return 1 / (1 + Math.exp(-s)); };
export const doubt = (o, stage, M) => forest(M.stages[stage - 1], clues(o, stage));
const loads = c => c === 200 || c === 403;
// What to do after a look. Returns the next step: 'today', 'before', or a verdict: fine, taken, open, dead, ask.
export function decide(o, stage, M) { const next = choose(o, stage, M); (o.trace ||= []).push({stage, p: o.p == null ? null : Math.round(o.p * 100), next}); return next; }
// One of the 10,000 most visited sites, registered before the link was written: an unsure score is not worth a person's time.
export const steady = o => !!(o.rank && o.rank <= 10000 && o.reg?.reg && o.seen && o.reg.reg < o.seen);
function choose(o, stage, M) {
  if (o.reg?.s === 'free') return 'open';
  const p = o.p = doubt(o, stage, M), c = M.cut[stage - 1];
  if (stage === 1) return p < c.lo ? 'fine' : 'today';
  if (stage === 2 && !loads(o.now?.code)) return o.now?.code === 'busy' || o.now?.code === 'no answer' ? 'ask' : 'dead';
  if (p < c.lo) return 'fine'; if (p >= c.hi) return 'taken';
  return stage === 2 ? 'before' : steady(o) ? 'fine' : 'ask';
}
// Walks one address through its looks. `eyes` holds the functions that look, so tests can replace them with saved answers.
export async function inspect(o, M, eyes, tell = () => {}) {
  o.looks = []; o.trace = [];
  o.reg = await eyes.registry(o.domain); o.looks.push('owner'); let next = decide(o, 1, M); tell(o, next);
  if (next === 'today') { o.now = await eyes.today(o); o.looks.push('today'); next = decide(o, 2, M); tell(o, next); }
  if (next === 'before') { o.old = await eyes.before(o.domain); o.looks.push('before'); if (!o.seen && o.old?.when) { o.seen = o.old.when; o.seenFrom = 'archive'; } next = decide(o, 3, M); tell(o, next); }
  return finish(o, next, null, tell);
}
function finish(o, verdict, why, tell) { o.verdict = verdict; if (why) o.why = why; tell(o, verdict); return o; }
// When no look at today's page worked: a name registered after the link was written goes to a person, the rest stay unknown.
export const unseen = o => o.reg?.reg && o.seen && o.reg.reg > o.seen ? 'ask' : 'unread';
// A whole page or country. The registry is cheap, so every name is asked there first. Opening pages is costly, so reads go to the most doubtful names first.
export async function survey(names, M, eyes, tell = () => {}, {reads = 30, asks = 8, opens = 4, live = () => true} = {}) {
  const pool = (n, L, f) => { const q = [...L]; return Promise.all(Array.from({length: n}, async () => { for (let x; live() && (x = q.shift());) await f(x); })); }, open = [];
  await pool(asks, names, async o => { o.looks = ['owner']; o.trace = []; o.reg = await eyes.registry(o.domain); const next = decide(o, 1, M); if (next === 'today') { o.step = 'queued'; open.push(o); tell(o, next); } else finish(o, next, null, tell); });
  open.sort((a, b) => b.p - a.p); let left = reads;
  await pool(opens, open, async o => {
    if (left-- <= 0) return finish(o, 'later', 'budget', tell);
    tell(o, 'opening'); const failed = () => o.now.code === 'busy' || o.now.code === 'no answer'; o.now = await eyes.today(o); if (failed()) { await new Promise(r => setTimeout(r, eyes.rest ?? 0)); o.now = await eyes.today(o); }
    if (failed()) { o.now = null; return finish(o, unseen(o), 'unread', tell); }
    o.looks.push('today'); let next = decide(o, 2, M);
    if (next === 'before') { tell(o, next); o.old = await eyes.before(o.domain); o.looks.push('before'); if (!o.seen && o.old?.when) { o.seen = o.old.when; o.seenFrom = 'archive'; } next = decide(o, 3, M); }
    finish(o, next, null, tell);
  });
  return names;
}
// The person's answer to "Is this still the same site?" always wins.
export function answered(o, a) { o.person = a; o.verdict = a === 'same' ? 'fine' : a === 'other' ? 'taken' : 'ask'; return o; }
