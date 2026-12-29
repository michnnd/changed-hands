// Evidence log. Each line carries the fingerprint of the line before it, so a later change shows.
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const body = e => JSON.stringify([e.n, e.at, e.who, e.what, e.data ?? null, e.prev]);
export class Log {
  constructor() { this.rows = []; this.q = Promise.resolve(); }
  add(who, what, data) { const at = new Date().toISOString(); return this.q = this.q.then(async () => { const e = {n: this.rows.length + 1, at, who, what, data, prev: this.rows.at(-1)?.hash || '0'}; e.hash = await sha(body(e)); this.rows.push(e); return e; }); }
}
// Returns the number of the first line that does not fit, or 0.
export async function verify(rows) { let prev = '0'; for (const [i, e] of rows.entries()) { if (e.n !== i + 1 || e.prev !== prev || e.hash !== await sha(body(e))) return i + 1; prev = e.hash; } return 0; }
