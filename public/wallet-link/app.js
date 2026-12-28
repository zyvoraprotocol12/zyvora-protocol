import { check, readPair } from './link.js?v=1';
import { short } from '/map/links.js?v=4';
import { cardHtml, mountCard, pen } from '/score-card-v1.js?v=2';
const $ = id => document.getElementById(id), EXPLORER = 'https://explorer.solana.com/';
const MARK = { bad: '!', warn: '!', info: 'i', none: '–', unknown: '?', wait: '…' }, WORD = { bad: 'Linked', warn: 'Possible link', info: 'Weak clue', none: 'Not found', unknown: 'Not checked', wait: 'Checking' };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const say = (t, kind = '') => { $('status').textContent = t; $('status').dataset.kind = kind; $('status').hidden = !t; };
const pause = ms => new Promise(ok => setTimeout(ok, ms));
const link = (href, text, label) => { const a = el('a', '', text); a.href = href; if (label) a.setAttribute('aria-label', label); if (/^https/.test(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } return a; };
let ticket = 0, cardKey = '';
async function post(url, body) {
  const r = await fetch(url, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(35000) });
  const d = await r.json().catch(() => null); if (!r.ok || !d) throw Object.assign(Error(d?.error || 'The check did not finish. Please try again.'), { status: r.status, kind: d?.kind }); return d;
}
const wallet = (address, extra, n) => post('/map/api.php', { address, ...extra }).catch(e => { if (e.kind || e.status === 400) e.message = 'The ' + n + ' wallet: ' + e.message; throw e; });
/** The token list of a wallet, or null. The public network limits bursts, so a failed list is tried once more after a pause. */
async function tokens(value, again = true) {
  const list = await post('/api-v6.php', { action: 'wallet', network: 'mainnet', value, consent: true }).then(d => d.data?.tokensComplete ? d.data.tokens : null).catch(() => null);
  if (list || !again) return list; await pause(6000); return tokens(value, false);
}
/** Reads the remaining transactions of both wallets in turns. Stops when a new check starts. */
async function readRest(list, t, update) {
  const tries = {}, end = Date.now() + 240000; let fails = 0, i = 0;
  while (list.some(d => d.rest.length) && t === ticket && fails < 6 && Date.now() < end) {
    const d = list[i++ % 2]; if (!d.rest.length) continue; const part = d.rest.splice(0, d.step); let e;
    try { e = await post('/map/api.php', { address: d.address, more: part, last: d.last, with: d.with }); } catch { fails++; d.rest.unshift(...part); await pause(4000); continue; }
    if (t !== ticket) return; for (const s of e.rest) if ((tries[s] = (tries[s] || 0) + 1) < 3) d.rest.push(s);
    d.read += e.read; d.moves.push(...e.moves); d.signed.push(...(e.signed || [])); if (e.firstChecked) { d.firstChecked = true; d.first = e.first; } d.reading = d.rest.length > 0; update();
  }
}
async function run() {
  let pair; try { pair = readPair($('a').value, $('b').value); } catch (e) { say(e.message, 'bad'); $(e.box === 'second' ? 'b' : 'a').focus(); return; }
  const t = ++ticket; $('go').disabled = true; $('go').textContent = 'Checking…'; $('report').hidden = true; cardKey = ''; say('Reading public data for both wallets. The first results usually take about 10 seconds.');
  try {
    const [x, y] = await Promise.all([wallet(pair[0], { with: pair[1] }, 'first'), wallet(pair[1], {}, 'second')]); if (t !== ticket) return;
    [$('a').value, $('b').value] = pair; x.with = pair[1]; for (const d of [x, y]) { d.reading = d.rest.length > 0; d.signed ||= []; }
    let held = [null, null], waiting = true; const update = first => { if (t === ticket) show(x, y, held, waiting, first); };
    say(''); update(true); $('go').disabled = false; $('go').textContent = 'Check link';
    await readRest([x, y], t, update); if (t !== ticket) return; x.reading = y.reading = false; update();
    const one = await tokens(pair[0]); if (t !== ticket) return; held = [one, one && await tokens(pair[1])]; waiting = false; update();
  } catch (e) { if (t === ticket) say(['TimeoutError', 'TypeError'].includes(e.name) ? 'The check did not finish. Check your connection and try again.' : e.message, 'bad'); }
  finally { if (t === ticket) { $('go').disabled = false; $('go').textContent = 'Check link'; } }
}
function line(r) {
  const li = el('li', 'x-' + (r.status === 'info' ? 'warn' : ['bad', 'warn'].includes(r.status) ? r.status : 'unknown')), mark = el('span', 'x-mark', MARK[r.status]), box = el('div'), refs = el('p', 'l-refs'); mark.setAttribute('aria-hidden', 'true');
  box.append(el('strong', '', r.title), el('span', 'l-word', WORD[r.status]), el('p', '', r.text));
  refs.append(...r.wallets.map(w => link(EXPLORER + 'address/' + w, short(w) + ' ↗', 'Open wallet ' + w + ' in Solana Explorer')), ...r.tokens.map(m => link('/xray/#' + m, short(m), 'Open Token X-Ray for ' + m)), ...r.txs.map((s, i) => link(EXPLORER + 'tx/' + s, 'Transaction' + (r.txs.length > 1 ? ' ' + (i + 1) : '') + ' ↗')));
  if (refs.childNodes.length) box.append(refs); li.append(mark, box); return li;
}
const count = d => d.read + ' of ' + (d.complete ? d.seen.toLocaleString('en-US') : '1,000 or more');
function show(x, y, held, waiting, first) {
  const c = check(x, y, ...held); if (waiting || c.reading) { const r = c.rows[4]; if (held[0] === null || held[1] === null) { r.status = waiting ? 'wait' : 'unknown'; r.text = waiting ? 'Reading token lists.' : 'The token lists did not load.'; } }
  if ($('title').textContent !== c.title || first) $('title').textContent = c.title; $('text').textContent = c.text; $('verdict').dataset.tone = c.tone;
  const at = $('checks').contains(document.activeElement) ? document.activeElement.href : null; $('checks').replaceChildren(...c.rows.map(line)); if (at) [...$('checks').querySelectorAll('a')].find(a => a.href === at)?.focus({ preventScroll: true });
  $('more').hidden = !c.reading; $('more').textContent = 'Reading more transactions: ' + (x.read + y.read) + ' of ' + (x.asked + y.asked) + ' done. The full check usually takes 1 to 2 minutes.';
  $('notes').textContent = 'First wallet: read ' + count(x) + ' transactions. Second wallet: read ' + count(y) + '.' + (x.both === null ? ' We could not search for transactions that name both wallets.' : ' We also searched the newest 1,000 of each wallet for transactions that name both.');
  $('share').hidden = c.reading || waiting; if (!$('share').hidden && cardKey !== c.key) { cardKey = c.key; $('share').innerHTML = cardHtml(CARD); document.documentElement.dataset.theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light'; mountCard(c, CARD); }
  if (first) { $('report').hidden = false; $('report').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); $('title').focus({ preventScroll: true }); }
}
const CARD = {
  title: 'Share this result', file: 'zyvora-wallet-link-check', label: 'Preview of the Wallet Link Check card', about: 'The card shows no wallet addresses, amounts or transactions. It is made on your device and is not uploaded.',
  post: () => 'You have a main wallet and a secret one. Are you sure nobody can connect them?\n\nCheck both: https://zyvoraprotocol.com/wallet-link/',
  draw(canvas, r, style) {
    const { g, c, text } = pen(canvas, style), tone = { bad: c.low, warn: c.fair, unknown: c.sub }[r.tone], colour = { bad: c.low, warn: c.fair, info: c.fair }, Y = 330;
    text('ZYVORA', 70, 104, 36, c.text, 800); text('WALLET LINK CHECK', 70, 142, 22, c.brand, 700); text(r.title, 70, 232, 62, tone, 800, 940);
    const dot = (x, name) => { g.beginPath(); g.arc(x, Y + 40, 62, 0, 7); g.fillStyle = c.brand; g.fill(); g.textAlign = 'center'; text(name, x, Y + 49, 27, c.bg, 800); g.textAlign = 'left'; };
    g.beginPath(); g.moveTo(330, Y + 40); g.lineTo(750, Y + 40); g.strokeStyle = tone; g.lineWidth = r.tone === 'bad' ? 12 : 7; g.setLineDash(r.tone === 'bad' ? [] : [16, 18]); g.globalAlpha = r.tone === 'unknown' ? .5 : 1; g.stroke(); g.globalAlpha = 1; g.setLineDash([]); dot(270, 'Wallet'); dot(810, 'Wallet');
    r.rows.forEach((w, i) => { const y = 482 + i * 88; g.beginPath(); g.roundRect(70, y, 940, 74, 16); g.fillStyle = c.panel; g.fill(); text(w.title, 100, y + 48, 31, c.text, 650, 500); g.textAlign = 'right'; text(WORD[w.status], 980, y + 48, 31, colour[w.status] || c.sub, 750); g.textAlign = 'left'; });
    text('Check yours: zyvoraprotocol.com/wallet-link', 70, 998, 34, c.brand, 700, 940); text('From some public Solana transactions. It does not prove who owns a wallet.', 70, 1038, 22, c.sub, 500, 940);
  }
};
$('form').onsubmit = e => { e.preventDefault(); run(); };
