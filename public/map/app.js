import { cleanAddress, linkMap, verdict, compare, short } from './links.js?v=1';
import { cardHtml, mountCard, pen } from '/score-card-v1.js?v=2';
const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg', EXPLORER = 'https://explorer.solana.com/address/';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const svg = (tag, at, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text != null) e.textContent = text; return e; };
const say = (t, kind = '') => { $('status').textContent = t; $('status').dataset.kind = kind; $('status').hidden = !t; };
const link = (href, text) => { const a = el('a', '', text); a.href = href; if (/^https/.test(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } return a; };
const date = t => t ? new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const MAX = 7; let current = null, ticket = 0;
async function load(address) {
  const r = await fetch('/map/api.php', { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address }), signal: AbortSignal.timeout(40000) });
  const d = await r.json().catch(() => null); if (!r.ok || !d) throw Object.assign(Error(d?.error || 'The map did not finish. Please try again.'), { kind: d?.kind }); return d;
}
async function run() {
  let a, b = ''; try { a = cleanAddress($('address').value); } catch (e) { say(e.message, 'bad'); $('address').focus(); return; }
  if ($('second').value.trim()) { try { b = cleanAddress($('second').value); if (b === a) throw Error('Paste two different wallets.'); } catch (e) { say(e.message, 'bad'); $('second').focus(); return; } }
  const t = ++ticket; $('go').disabled = true; $('go').textContent = 'Mapping…'; $('report').hidden = true; current = null; say(b ? 'Reading public transfers of both wallets. This can take up to a minute.' : 'Reading public transfers. This can take up to 30 seconds.');
  try {
    const d = await load(a); if (t !== ticket) return; const e = b ? await load(b) : null; if (t !== ticket) return;
    $('address').value = a; say(''); show(d, e);
  } catch (e) {
    if (t !== ticket) return; say(['TimeoutError', 'TypeError'].includes(e.name) ? 'The map did not finish. Check your connection and try again.' : e.message, 'bad');
    if (e.kind === 'token') $('status').append(' ', link('/xray/#' + a, 'Check it with Token X-Ray'));
  } finally { if (t === ticket) { $('go').disabled = false; $('go').textContent = 'Draw map'; } }
}
function item(w, extra) {
  const li = el('li'), top = el('div', 'm-row'); top.append(link(EXPLORER + w.id, short(w.id) + ' ↗')); top.firstChild.title = w.id;
  if (w.first) top.append(el('span', 'tag', 'First funder')); if (w.in.n && w.out.n) top.append(el('span', 'tag', 'Both ways')); if (extra) top.append(el('span', 'tag', extra)); li.append(top);
  if (w.in.n) li.append(el('p', '', 'Sent to this wallet: ' + w.inText)); if (w.out.n) li.append(el('p', '', 'Received from this wallet: ' + w.outText));
  if (w.first && !w.in.n) li.append(el('p', '', 'Sent the first SOL')); if (w.last) li.append(el('p', 'm-date', w.n + (w.n > 1 ? ' transfers' : ' transfer') + ', last on ' + date(w.last))); return li;
}
function show(d, e) {
  const m = linkMap(d), v = verdict(d, m), m2 = e && linkMap(e), c = m2 && compare(m, m2); current = { d, m, v, c, m2 };
  $('title').textContent = v.title; $('text').textContent = v.text; $('verdict').dataset.tone = v.tone;
  $('versus').hidden = !c; if (c) { $('versus').dataset.tone = c.tone; $('versus').replaceChildren(el('strong', '', c.title), el('p', '', c.text), ...(c.shared.length ? [el('p', '', 'Shared: ' + c.shared.slice(0, 5).map(short).join(', '))] : [])); }
  $('links').replaceChildren(...m.links.map(w => item(w, w.id === m2?.address ? 'Your second wallet' : c?.shared.includes(w.id) ? 'Shared' : ''))); $('links-box').hidden = !m.links.length;
  $('spam').replaceChildren(...m.spam.map(w => item(w))); $('spam-box').hidden = !m.spam.length; $('spam-title').textContent = 'Not counted: ' + m.spam.length + ' possible spam ' + (m.spam.length > 1 ? 'senders' : 'sender');
  const notes = [!d.seen ? 'This wallet has no successful transactions yet.' : d.complete && d.read === d.seen ? 'Read all ' + d.seen + ' transactions of this wallet.' : 'Read ' + d.read + ' of ' + (d.complete ? d.seen.toLocaleString('en-US') : '1,000 or more') + ' transactions: the newest ones' + (d.complete && d.asked > 20 ? ' and the first ones' : '') + '.'];
  if (d.read < d.asked) notes.push((d.asked - d.read) + ' did not load, so some links may be missing.');
  if (d.apps) notes.push(d.apps + (d.apps > 1 ? ' were' : ' was') + ' trades or app activity, which are not drawn here but are also public.');
  if (!d.first && d.seen) notes.push(!d.complete ? 'This wallet is too active for us to find its first funder.' : d.firstChecked ? 'The first transaction did not show a clear funder.' : 'The first transaction did not load, so the first funder is unknown.');
  for (const k of document.querySelectorAll('.m-key [data-two]')) k.hidden = !m2;
  $('notes').textContent = notes.join(' ');
  $('share').innerHTML = cardHtml(CARD); document.documentElement.dataset.theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light'; mountCard(current, CARD);
  $('report').hidden = false; draw(); $('report').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); $('title').focus({ preventScroll: true });
}
const size = (w, most) => 0.55 + 0.45 * Math.sqrt(w.n / most || 0);
/** Where each bubble goes. Also used by the share card. */
function layout(m, W, H, r) {
  const most = Math.max(1, ...m.links.map(w => w.n)), col = (list, x) => list.slice(0, MAX).map((w, i, l) => ({ w, x, y: H * (i + 1) / (l.length + 1), r: r * size(w, most), line: 1.5 + 5 * Math.sqrt(w.n / most || 0) }));
  return { from: col(m.from, r + W * 0.04), to: col(m.to, W - r - W * 0.04) };
}
function draw() {
  if (!current) return; const { m, m2, c } = current, box = $('map'), W = Math.max(280, Math.round(box.clientWidth)), narrow = W < 560, r = narrow ? 19 : 28, rows = Math.max(1, Math.min(MAX, m.from.length), Math.min(MAX, m.to.length)), H = Math.max(260, rows * (narrow ? 78 : 92) + 40), L = layout(m, W, H, r + (narrow ? 14 : 34)), cx = W / 2, cy = H / 2, R = narrow ? 34 : 50;
  const s = svg('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': $('title').textContent + '. The list below has the details.' });
  const curve = (x1, y1, x2, y2) => 'M' + x1 + ' ' + y1 + ' C' + (x1 + x2) / 2 + ' ' + y1 + ' ' + (x1 + x2) / 2 + ' ' + y2 + ' ' + x2 + ' ' + y2;
  for (const n of L.from) s.append(svg('path', { d: curve(n.x, n.y, cx, cy), class: 'm-line', 'stroke-width': n.line }));
  for (const n of L.to) s.append(svg('path', { d: curve(cx, cy, n.x, n.y), class: 'm-line m-out', 'stroke-width': n.line }));
  s.append(svg('circle', { cx, cy, r: R, class: 'm-me' }), svg('text', { x: cx, y: cy + (narrow ? 4 : 5), class: 'm-me-text' }, narrow ? 'Wallet' : 'This wallet'));
  for (const n of [...L.from, ...L.to]) {
    const a = svg('a', { href: EXPLORER + n.w.id, target: '_blank', rel: 'noopener noreferrer' }), rr = (narrow ? 19 : 28) * size(n.w, Math.max(1, ...m.links.map(w => w.n)));
    a.append(svg('title', {}, n.w.id + (n.w.first ? ' (first funder)' : '')), svg('circle', { cx: n.x, cy: n.y, r: rr, class: 'm-node' + (n.w.id === m2?.address ? ' m-second' : n.w.first ? ' m-first' : c?.shared.includes(n.w.id) ? ' m-shared' : '') }), svg('text', { x: n.x, y: n.y + rr + 15, class: 'm-label' }, short(n.w.id))); s.append(a);
  }
  if (!m.links.length) s.append(svg('text', { x: cx, y: cy + R + 28, class: 'm-label' }, 'No links to draw'));
  $('from-head').textContent = 'Came from' + (m.from.length > MAX ? ' (' + MAX + ' of ' + m.from.length + ')' : ''); $('to-head').textContent = 'Went to' + (m.to.length > MAX ? ' (' + MAX + ' of ' + m.to.length + ')' : ''); box.replaceChildren(s);
}
const CARD = {
  title: 'Share this map', file: 'zyvora-link-map', label: 'Preview of the link map card', about: 'The card shows no wallet addresses or amounts. It is made on your device and is not uploaded.',
  post: ({ v }) => (v.n ? v.n + (v.n > 1 ? ' wallets' : ' wallet') + ' can be linked to my Solana wallet, and anyone can see it.' : 'I mapped my Solana wallet and found no plain links to other wallets.') + '\n\nMap yours: https://zyvoraprotocol.com/map/',
  draw(canvas, { m, v }, style) {
    const { g, c, text } = pen(canvas, style), W = 940, H = 520, ox = 70, oy = 330, L = layout(m, W, H, 46), cx = W / 2, cy = H / 2, most = Math.max(1, ...m.links.map(w => w.n));
    text('ZYVORA', 70, 104, 36, c.text, 800); text('LINK MAP', 70, 142, 22, c.brand, 700);
    text(v.n ? v.n + (v.n > 1 ? ' wallets can be linked' : ' wallet can be linked') : 'No wallet links found', 70, 232, 62, c.ink, 800, 940); text(v.n ? 'to mine by anyone, from public data' : 'in the public transactions we read', 70, 284, 32, c.sub, 500, 940);
    const curve = n => { g.beginPath(); g.moveTo(ox + n.x, oy + n.y); g.bezierCurveTo(ox + (n.x + cx) / 2, oy + n.y, ox + (n.x + cx) / 2, oy + cy, ox + cx, oy + cy); g.strokeStyle = c.brand; g.globalAlpha = 0.45; g.lineWidth = n.line * 1.6; g.stroke(); g.globalAlpha = 1; };
    const dot = (x, y, r, fill) => { g.beginPath(); g.arc(ox + x, oy + y, r, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); };
    [...L.from, ...L.to].forEach(curve); for (const n of [...L.from, ...L.to]) dot(n.x, n.y, 30 * size(n.w, most), n.w.first ? c.fair : c.brand);
    dot(cx, cy, 74, c.ink); g.textAlign = 'center'; text('My wallet', ox + cx, oy + cy + 9, 27, c.bg, 800); g.textAlign = 'left';
    if (m.from.length) text('Came from', 70, 880, 26, c.sub, 700); if (m.to.length) { g.textAlign = 'right'; text('Went to', 1010, 880, 26, c.sub, 700); g.textAlign = 'left'; }
    if (m.first) { dot(cx - 100, 872 - oy, 11, c.fair); text('First funder', 460, 881, 26, c.fair, 700); }
    text('Map yours: zyvoraprotocol.com/map', 70, 998, 34, c.brand, 700, 940); text('From some public Solana transactions. A hint, not proof of who owns a wallet.', 70, 1038, 22, c.sub, 500, 940);
  }
};
$('form').onsubmit = e => { e.preventDefault(); run(); };
let wait; addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(draw, 150); });
