import { check, readWallet } from './approvals.js?v=2';
const $ = id => document.getElementById(id), EXPLORER = 'https://explorer.solana.com/address/';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const say = (t, kind = '') => { $('status').textContent = t; $('status').dataset.kind = kind; $('status').hidden = !t; };
const link = (href, text) => { const a = el('a', '', text); a.href = href; if (/^https/.test(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } return a; };
let ticket = 0;
async function read(value) {
  const r = await fetch('/api-v6.php', { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'approvals', network: 'mainnet', value, consent: true }), signal: AbortSignal.timeout(28000) });
  const d = await r.json().catch(() => null); if (!r.ok || !d?.data) throw Error(d?.error || 'The check did not finish. Please try again.'); return d.data;
}
const line = (label, address) => { const p = el('p', 'r-to'); p.append(label + ' ', link(EXPLORER + address, address)); return p; };
function row(x) {
  const li = el('li', x.live ? 'x-bad' : 'x-warn'), box = el('div'), mark = el('span', 'x-mark', '!'); mark.setAttribute('aria-hidden', 'true');
  box.append(el('strong', '', x.title), el('p', '', x.text), line('Who:', x.who), line('Token account:', x.account));
  if (!x.known) { const p = el('p'); p.append('Unknown token. ', link('/xray/#' + x.mint, 'Open Token X-Ray')); box.append(p); }
  li.append(mark, box); return li;
}
function show(d) {
  const r = check(d); $('title').textContent = r.title; $('text').textContent = r.text; $('verdict').dataset.tone = r.tone;
  $('paid').replaceChildren(...r.list.map(row)); $('notes').replaceChildren(...r.notes.map(n => el('li', '', n))); $('notes').hidden = !r.notes.length; $('fix').hidden = !r.list.length;
  $('report').hidden = false; $('report').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); $('title').focus({ preventScroll: true });
}
$('form').onsubmit = async e => {
  e.preventDefault(); let a; try { a = readWallet($('mine').value); } catch (x) { say(x.message, 'bad'); $('mine').focus(); return; }
  const t = ++ticket; $('go').disabled = true; $('go').textContent = 'Checking…'; $('report').hidden = true; say('Reading token accounts from Solana…');
  try { const d = await read(a); if (t !== ticket) return; $('mine').value = a; say(''); show(d); }
  catch (x) { if (t === ticket) say(['TimeoutError', 'TypeError'].includes(x.name) ? 'The check did not finish. Check your connection and try again.' : x.message, 'bad'); }
  finally { if (t === ticket) { $('go').disabled = false; $('go').textContent = 'Check approvals'; } }
};
