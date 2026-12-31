import { readWallet } from '../approvals/approvals.js?v=1';
import { label, rentReport } from './rent.js?v=1';
import { sol } from '../toolkit-v1.js?v=1';
const $ = id => document.getElementById(id), EXPLORER = 'https://explorer.solana.com/address/', MAX = 10;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const say = (t, kind = '') => { $('status').textContent = t; $('status').dataset.kind = kind; $('status').hidden = !t; };
let ticket = 0;
async function read(value) {
  const r = await fetch('/api-v6.php', { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'rent', network: 'mainnet', value, consent: true }), signal: AbortSignal.timeout(28000) });
  const d = await r.json().catch(() => null); if (!r.ok || !d?.data) throw Error(d?.error || 'The check did not finish. Please try again.'); return d.data;
}
function row(x) {
  const li = el('li', 'x-ok'), box = el('div'), mark = el('span', 'x-mark', '↩'), p = el('p', 'r-to'), a = el('a', '', x.account); mark.setAttribute('aria-hidden', 'true');
  a.href = EXPLORER + x.account; a.target = '_blank'; a.rel = 'noopener noreferrer'; p.append('Account to close: ', a);
  box.append(el('strong', '', sol(x.lamports)), el('p', '', label(x.mint) + ', balance 0'), p); li.append(mark, box); return li;
}
function show(d) {
  const r = rentReport(d); $('title').textContent = r.title; $('text').textContent = r.text; $('verdict').dataset.tone = r.tone;
  $('paid').replaceChildren(...r.list.slice(0, MAX).map(row)); $('more').textContent = d.empty > MAX ? 'And ' + (d.empty - MAX) + ' more. The total above counts all of them.' : ''; $('more').hidden = d.empty <= MAX;
  $('notes').replaceChildren(...r.notes.map(n => el('li', '', n))); $('notes').hidden = !r.notes.length; $('fix').hidden = !d.empty;
  $('facts-box').replaceChildren(...r.facts.map(([k, v]) => { const b = el('div'); b.append(el('dt', '', k), el('dd', '', v)); return b; })); $('facts-box').hidden = !r.facts.length;
  $('report').hidden = false; $('report').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); $('title').focus({ preventScroll: true });
}
$('form').onsubmit = async e => {
  e.preventDefault(); let a; try { a = readWallet($('mine').value); } catch (x) { say(x.message, 'bad'); $('mine').focus(); return; }
  const t = ++ticket; $('go').disabled = true; $('go').textContent = 'Checking…'; $('report').hidden = true; say('Reading token accounts from Solana…');
  try { const d = await read(a); if (t !== ticket) return; $('mine').value = a; say(''); show(d); }
  catch (x) { if (t === ticket) say(['TimeoutError', 'TypeError'].includes(x.name) ? 'The check did not finish. Check your connection and try again.' : x.message, 'bad'); }
  finally { if (t === ticket) { $('go').disabled = false; $('go').textContent = 'Check deposits'; } }
};
