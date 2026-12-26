import { readInput, compare } from './link.js?v=1';
const $ = id => document.getElementById(id), EXAMPLE = 'B5oqVJCjReGwmL3cwuptQYX7ZKrjMDSugS5cEQ2Cbond';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const say = (t, kind = '') => { const s = $('status'); s.hidden = !t; s.dataset.kind = kind; s.textContent = t; };
const link = (text, href) => { const a = el('a', 'm-follow n-link', text); a.href = href; return a; };
function box(id, tone, title, text) { const b = $(id); b.dataset.tone = tone; b.querySelector('h2,h3').textContent = title; b.querySelector('p').textContent = text; b.hidden = false; }
function row(list, name, value, mono) { if (!value) return; const d = el('div'); d.append(el('dt', '', name), el('dd', mono ? 's-mono' : '', value)); list.append(d); }
let busy = false;
async function run() {
  if (busy) return; let d; try { d = readInput($('to').value); } catch (e) { $('report').hidden = true; say(e.message, 'bad'); $('to').focus(); return; }
  busy = true; $('go').disabled = true; $('go').textContent = 'Checking…'; $('report').hidden = true; say('');
  try { if (d.site) showSite(d.site); else { say('Asking the Solana network…'); show(d, await ask(d.address)); say(''); } }
  catch (e) { say(['TimeoutError', 'TypeError'].includes(e.name) ? 'The check did not finish. Check your connection and try again.' : e.message, 'bad'); }
  finally { busy = false; $('go').disabled = false; $('go').textContent = 'Check it'; }
}
async function ask(address) {
  const r = await fetch('/send/api.php', { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address }), signal: AbortSignal.timeout(20000) });
  const d = await r.json().catch(() => null); if (!r.ok || !d) throw Error(d?.error || 'The check did not finish. Please try again.'); return d;
}
function open() { $('report').hidden = false; $('report').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); $('title').focus({ preventScroll: true }); }
function reset() { for (const id of ['same', 'pay']) $(id).hidden = true; $('acts').replaceChildren(); $('details').replaceChildren(); $('pay-list').replaceChildren(); }
function showSite(host) {
  reset(); box('verdict', 'warn', 'A website will build this payment', 'The link does not say who gets paid or how much. ' + host + ' decides that when you open it. We did not contact it.');
  row($('details'), 'Website', host, true); $('tip').textContent = 'Before you approve, read the amount and the changes in your wallet app. Stop if they are not what you expect.'; open();
}
function show(d, r) {
  reset(); box('verdict', r.tone, r.title, r.text); row($('details'), 'Address', r.address, true); row($('details'), 'Wallet that owns it', r.wallet, true); row($('details'), 'Token it holds', r.token, true); row($('details'), 'Program', r.program, true);
  if (r.kind === 'token') $('acts').append(link('Run Token X-Ray ↗', '/xray/#' + r.address)); if (['wallet', 'app_wallet', 'empty'].includes(r.kind)) $('acts').append(link('Open Link Map ↗', '/map/'));
  if (r.wallet) { const b = el('button', 'm-follow', 'Check the owner wallet'); b.type = 'button'; b.onclick = () => { $('to').value = r.wallet; run(); }; $('acts').append(b); }
  const c = compare(r.address, $('expect').value); if (c) box('same', c.tone, c.title, c.text);
  // A mismatch is the most important result, so it comes first and nothing else looks like a go-ahead.
  const stop = c?.tone === 'bad'; if (stop && r.tone === 'ok') $('verdict').dataset.tone = ''; $(stop ? 'same' : 'verdict').parentNode.insertBefore($(stop ? 'same' : 'verdict'), $(stop ? 'verdict' : 'same'));
  if (d.pay) {
    const p = d.pay, l = $('pay-list'), unit = p.asset ?? 'of an unknown token'; row(l, 'It asks for', p.amount ? p.amount + ' ' + unit : 'No amount is set. You choose it (' + (p.asset ?? 'unknown token') + ')');
    row(l, 'Token address', p.token, true); row(l, 'Name in the link', p.label); row(l, 'Message', p.message); row(l, 'Public memo', p.memo); $('pay').hidden = false;
    $('pay-note').textContent = 'Anyone can write any name or message into a link, so they do not prove who made it.' + (p.memo ? ' The memo is saved on Solana for everyone to read.' : '') + (p.asset === null ? ' Check the token address with Token X-Ray before you pay.' : '');
  }
  $('tip').textContent = 'Payments on Solana cannot be undone. For a large amount, send a small test first.'; open();
}
$('form').onsubmit = e => { e.preventDefault(); run(); };
$('example').onclick = () => { $('to').value = EXAMPLE; $('expect').value = ''; run(); };
