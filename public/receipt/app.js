import { ago, amount, readHash, readSignature, readWallet, receipt, receiptLink } from './receipt.js?v=2';
const $ = id => document.getElementById(id), EXPLORER = 'https://explorer.solana.com/';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const say = (t, kind = '') => { $('status').textContent = t; $('status').dataset.kind = kind; $('status').hidden = !t; };
const link = (href, text) => { const a = el('a', '', text); a.href = href; if (/^https/.test(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } return a; };
let ticket = 0, shown = '';
async function read(value) {
  const r = await fetch('/api-v6.php', { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'transaction', network: 'mainnet', value, consent: true }), signal: AbortSignal.timeout(25000) });
  const d = await r.json().catch(() => null); if (!r.ok || !d || !('data' in d)) throw Error(d?.error || 'The check did not finish. Please try again.'); return d.data;
}
const fact = (name, ...value) => { const b = el('div'), v = el('dd'); v.append(...value); b.append(el('dt', '', name), v); return b; };
function row(m, own) {
  const li = el('li', own ? 'x-ok' : 'x-unknown'), box = el('div'), mark = el('span', 'x-mark', own ? '✓' : '→'), to = el('p', 'r-to'); mark.setAttribute('aria-hidden', 'true');
  to.append(own ? 'To your address ' : 'To ', link(EXPLORER + 'address/' + m.wallet, m.wallet)); box.append(el('strong', '', amount(m)), to);
  if (m.mint) { const p = el('p'); p.append(m.asset ? 'Token address checked. ' : 'Unknown token. ', link('/xray/#' + m.mint, 'Open Token X-Ray')); box.append(p); }
  li.append(mark, box); return li;
}
function show(d, sig, mine) {
  const r = receipt(d, mine), from = [...new Set(r.sent.map(m => m.wallet))]; shown = sig;
  $('title').textContent = r.title; $('text').textContent = r.text; $('verdict').dataset.tone = r.tone;
  $('paid').replaceChildren(...r.got.slice(0, 10).map(m => row(m, r.own))); $('more').textContent = r.got.length > 10 ? 'And ' + (r.got.length - 10) + ' more. Open the explorer to see all of them.' : ''; $('more').hidden = r.got.length <= 10;
  $('notes').replaceChildren(...r.notes.map(n => el('li', '', n))); $('notes').hidden = !r.notes.length;
  const facts = []; if (d) {
    if (from.length || d.signers?.length) facts.push(fact('Paid by', ...(from.length ? from : d.signers).slice(0, 3).map(a => { const p = el('span', 'r-line'); p.append(link(EXPLORER + 'address/' + a, a)); return p; })));
    facts.push(fact('Time', d.blockTime ? new Date(d.blockTime * 1000).toLocaleString() + ' (' + ago(Date.now() / 1000 - d.blockTime) + ')' : 'Not available'));
    facts.push(fact('Status', d.meta?.err != null ? 'Failed' : { finalized: 'Final', confirmed: 'Confirmed, final in a few seconds', processed: 'Not confirmed yet' }[d.confirmationStatus] || 'Not known'));
  }
  const s = el('span', 'r-line'); s.append(link(EXPLORER + 'tx/' + sig, sig)); facts.push(fact('Transaction', s)); $('facts-box').replaceChildren(...facts);
  $('actions').hidden = !d || d.meta?.err != null || !r.got.length; $('share').hidden = !navigator.share; $('share-status').textContent = '';
  $('report').hidden = false; $('report').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); $('title').focus({ preventScroll: true });
}
$('form').onsubmit = async e => {
  e.preventDefault(); let sig, mine; try { sig = readSignature($('sig').value); } catch (x) { say(x.message, 'bad'); $('sig').focus(); return; } try { mine = readWallet($('mine').value); } catch (x) { say(x.message, 'bad'); $('mine').focus(); return; }
  const t = ++ticket; $('go').disabled = true; $('go').textContent = 'Checking…'; $('report').hidden = true; say('Reading the payment from Solana…');
  try { const d = await read(sig); if (t !== ticket) return; $('sig').value = sig; $('mine').value = mine; history.replaceState(null, '', '#' + sig); say(''); show(d, sig, mine); }
  catch (x) { if (t === ticket) say(['TimeoutError', 'TypeError'].includes(x.name) ? 'The check did not finish. Check your connection and try again.' : x.message, 'bad'); }
  finally { if (t === ticket) { $('go').disabled = false; $('go').textContent = 'Check payment'; } }
};
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(receiptLink(shown)); $('share-status').textContent = 'Receipt link copied.'; } catch { $('share-status').textContent = 'Copy did not work. Copy the address from your browser instead.'; } };
$('share').onclick = async () => { try { await navigator.share({ title: 'ZYVORA Payment Receipt', url: receiptLink(shown) }); } catch (e) { if (e.name !== 'AbortError') $('share-status').textContent = 'Sharing did not work. Use Copy receipt link instead.'; } };
// A receipt link only fills the box. Nothing is looked up until the visitor presses the button.
const fill = () => { const s = readHash(location.hash); if (!s || s === shown) return; $('sig').value = s; $('report').hidden = true; say('Someone sent you a receipt. Add your wallet address, then press Check payment to read it from Solana.'); };
addEventListener('hashchange', fill); fill();
