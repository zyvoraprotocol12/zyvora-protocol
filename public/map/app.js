import { cleanAddress, linkMap, verdict, short } from './links.js?v=3';
import { cardHtml, mountCard, pen } from '/score-card-v1.js?v=2';
const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg', EXPLORER = 'https://explorer.solana.com/address/';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const svg = (tag, at, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text != null) e.textContent = text; return e; };
const say = (t, kind = '') => { $('status').textContent = t; $('status').dataset.kind = kind; $('status').hidden = !t; };
const link = (href, text) => { const a = el('a', '', text); a.href = href; if (/^https/.test(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } return a; };
const date = t => t ? new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const MAX = 7, seen = new Map(); let current = null, ticket = 0, trail = [];
async function load(address) {
  const r = await fetch('/map/api.php', { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address }), signal: AbortSignal.timeout(50000) });
  const d = await r.json().catch(() => null); if (!r.ok || !d) throw Object.assign(Error(d?.error || 'The map did not finish. Please try again.'), { kind: d?.kind }); return d;
}
/** Opens a wallet. A followed wallet is added to the path; one that is already on the path cuts it back. */
async function open(address, follow) {
  const t = ++ticket, path = !follow ? [address] : trail.includes(address) ? trail.slice(0, trail.indexOf(address) + 1) : [...trail, address];
  $('go').disabled = true; $('go').textContent = 'Mapping…'; for (const b of document.querySelectorAll('.m-follow')) b.disabled = true; if (!follow) $('report').hidden = true;
  say('Reading public transfers of ' + short(address) + '. This can take up to 30 seconds.');
  try {
    const d = seen.get(address) || await load(address); if (t !== ticket) return; if (d.read === d.asked) seen.set(address, d); trail = path; say(''); show(d);
  } catch (e) {
    if (t !== ticket) return; say(['TimeoutError', 'TypeError'].includes(e.name) ? 'The map did not finish. Check your connection and try again.' : follow && e.kind === 'program' ? 'The trail stops here. ' + short(address) + ' belongs to a program or an app, not a normal wallet.' : e.message, 'bad');
    if (e.kind === 'token') $('status').append(' ', link('/xray/#' + address, 'Check it with Token X-Ray')); if (follow) $('status').scrollIntoView({ block: 'center' });
  } finally { if (t === ticket) { $('go').disabled = false; $('go').textContent = 'Draw map'; for (const b of document.querySelectorAll('.m-follow')) b.disabled = false; } }
}
function item(w, out, follow = true) {
  const li = el('li'), top = el('div', 'm-row'), side = out ? w.out : w.in; top.append(link(EXPLORER + w.id, short(w.id) + ' ↗')); top.firstChild.title = w.id;
  if (w.first && !out) top.append(el('span', 'tag', 'First funder')); if (w.in.n && w.out.n) top.append(el('span', 'tag', 'Both ways')); li.append(top, el('p', 'm-sum', side.n ? out ? w.outText : w.inText : 'Sent the first SOL'));
  if (side.n) li.append(el('p', 'm-date', side.n + (side.n > 1 ? ' transfers' : ' transfer') + ', last on ' + date(side.last)));
  if (follow) { const b = el('button', 'm-follow', 'Follow →'); b.type = 'button'; b.setAttribute('aria-label', 'Follow wallet ' + short(w.id)); b.onclick = () => open(w.id, true); li.append(b); } return li;
}
function show(d) {
  const m = linkMap(d), v = verdict(d, m); current = { d, m, v };
  $('title').textContent = v.title; $('text').textContent = v.text; $('verdict').dataset.tone = v.tone;
  $('trail').hidden = trail.length < 2; $('trail-list').replaceChildren(...trail.map((a, i) => { const li = el('li'), last = i === trail.length - 1, b = el(last ? 'strong' : 'button', '', short(a)); b.title = a; if (!last) { b.type = 'button'; b.className = 'm-follow'; b.onclick = () => open(a, true); } li.append(b); return li; }));
  for (const [box, list, ws, out] of [['to-box', 'to', m.to, true], ['from-box', 'from', m.from, false]]) { $(box).hidden = !ws.length; $(list).replaceChildren(...[...ws].sort((a, b) => out ? b.out.last - a.out.last : b.first - a.first || b.in.last - a.in.last).map(w => item(w, out))); }
  $('spam').replaceChildren(...m.spam.map(w => item(w, false, false))); $('spam-box').hidden = !m.spam.length; $('spam-title').textContent = 'Not counted: ' + m.spam.length + ' possible spam ' + (m.spam.length > 1 ? 'senders' : 'sender');
  const notes = [!d.seen ? 'This wallet has no successful transactions yet.' : d.complete && d.read === d.seen ? 'Read all ' + d.seen + ' transactions of this wallet.' : 'Read ' + d.read + ' of ' + (d.complete ? d.seen.toLocaleString('en-US') : '1,000 or more') + ' transactions: the newest ones' + (d.oldest ? ' and the first ones' : '') + '.'];
  if (d.read < d.asked) notes.push((d.asked - d.read) + ' did not load, so some transfers may be missing.');
  if (d.apps) notes.push(d.apps + (d.apps > 1 ? ' were' : ' was') + ' trades or app activity, which are not drawn here but are also public.');
  if (!d.first && d.seen) notes.push(!d.complete ? 'This wallet is too active for us to find its first funder.' : d.firstChecked ? 'The first transaction did not show a clear funder.' : 'The first transaction did not load, so the first funder is unknown.');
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
  if (!current) return; const { m } = current, box = $('map'), W = Math.max(280, Math.round(box.clientWidth)), narrow = W < 560, r = narrow ? 19 : 28, rows = Math.max(1, Math.min(MAX, m.from.length), Math.min(MAX, m.to.length)), H = Math.max(260, rows * (narrow ? 78 : 92) + 40), L = layout(m, W, H, r + (narrow ? 14 : 34)), cx = W / 2, cy = H / 2, R = narrow ? 34 : 50;
  const s = svg('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': $('title').textContent + '. The lists below have the details.' });
  const curve = (x1, y1, x2, y2) => 'M' + x1 + ' ' + y1 + ' C' + (x1 + x2) / 2 + ' ' + y1 + ' ' + (x1 + x2) / 2 + ' ' + y2 + ' ' + x2 + ' ' + y2;
  for (const n of L.from) s.append(svg('path', { d: curve(n.x, n.y, cx, cy), class: 'm-line', 'stroke-width': n.line }));
  for (const n of L.to) s.append(svg('path', { d: curve(cx, cy, n.x, n.y), class: 'm-line m-out', 'stroke-width': n.line }));
  s.append(svg('circle', { cx, cy, r: R, class: 'm-me' }), svg('text', { x: cx, y: cy + (narrow ? 4 : 5), class: 'm-me-text' }, narrow ? 'Wallet' : 'This wallet'));
  for (const n of [...L.from, ...L.to]) {
    const a = svg('a', { href: '#map', class: 'm-hop', 'aria-label': 'Follow wallet ' + short(n.w.id) }), rr = (narrow ? 19 : 28) * size(n.w, Math.max(1, ...m.links.map(w => w.n)));
    a.append(svg('title', {}, n.w.id + (n.w.first ? ' (first funder)' : '')), svg('circle', { cx: n.x, cy: n.y, r: rr, class: 'm-node' + (n.w.first ? ' m-first' : '') }), svg('text', { x: n.x, y: n.y + rr + 15, class: 'm-label' }, short(n.w.id))); a.addEventListener('click', e => { e.preventDefault(); if (!$('go').disabled) open(n.w.id, true); }); s.append(a);
  }
  if (!m.links.length) s.append(svg('text', { x: cx, y: cy + R + 28, class: 'm-label' }, 'No transfers to draw'));
  $('from-head').textContent = 'Came from' + (m.from.length > MAX ? ' (' + MAX + ' of ' + m.from.length + ')' : ''); $('to-head').textContent = 'Went to' + (m.to.length > MAX ? ' (' + MAX + ' of ' + m.to.length + ')' : ''); box.replaceChildren(s);
}
const CARD = {
  title: 'Share this map', file: 'zyvora-link-map', label: 'Preview of the link map card', about: 'The card shows no wallet addresses or amounts. It is made on your device and is not uploaded.',
  post: ({ v }) => 'I followed the money of a Solana wallet.' + (v.n ? ' ' + v.title + '.' : '') + '\n\nMap any wallet: https://zyvoraprotocol.com/map/',
  draw(canvas, { m, v }, style) {
    const { g, c, text } = pen(canvas, style), W = 940, H = 520, ox = 70, oy = 330, L = layout(m, W, H, 46), cx = W / 2, cy = H / 2, most = Math.max(1, ...m.links.map(w => w.n));
    text('ZYVORA', 70, 104, 36, c.text, 800); text('LINK MAP', 70, 142, 22, c.brand, 700);
    text(v.title, 70, 232, 56, c.ink, 800, 940); text('From public Solana transactions', 70, 284, 32, c.sub, 500, 940);
    const curve = n => { g.beginPath(); g.moveTo(ox + n.x, oy + n.y); g.bezierCurveTo(ox + (n.x + cx) / 2, oy + n.y, ox + (n.x + cx) / 2, oy + cy, ox + cx, oy + cy); g.strokeStyle = c.brand; g.globalAlpha = 0.45; g.lineWidth = n.line * 1.6; g.stroke(); g.globalAlpha = 1; };
    const dot = (x, y, r, fill) => { g.beginPath(); g.arc(ox + x, oy + y, r, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); };
    [...L.from, ...L.to].forEach(curve); for (const n of [...L.from, ...L.to]) dot(n.x, n.y, 30 * size(n.w, most), n.w.first ? c.fair : c.brand);
    dot(cx, cy, 74, c.ink); g.textAlign = 'center'; text('Wallet', ox + cx, oy + cy + 9, 30, c.bg, 800); g.textAlign = 'left';
    if (m.from.length) text('Came from', 70, 880, 26, c.sub, 700); if (m.to.length) { g.textAlign = 'right'; text('Went to', 1010, 880, 26, c.sub, 700); g.textAlign = 'left'; }
    if (m.first) { dot(cx - 100, 872 - oy, 11, c.fair); text('First funder', 460, 881, 26, c.fair, 700); }
    text('Map any wallet: zyvoraprotocol.com/map', 70, 998, 34, c.brand, 700, 940); text('From some public Solana transactions. A hint, not proof of who owns a wallet.', 70, 1038, 22, c.sub, 500, 940);
  }
};
$('form').onsubmit = e => { e.preventDefault(); let a; try { a = cleanAddress($('address').value); } catch (x) { say(x.message, 'bad'); $('address').focus(); return; } $('address').value = a; open(a, false); };
let wait; addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(draw, 150); });
