import { EXAMPLES, compare, readLink, readPair } from './compare.js?v=1';
const $ = id => document.getElementById(id), MARK = { ok: '✓', warn: '!', bad: '✕', unknown: '?' }, WORD = { ok: 'OK', warn: 'Caution', bad: 'Red flag', unknown: 'Not checked' };
let current = null, ticket = 0, preview = '', drawing = 0;
const STYLES = {
  light: { bg: '#f7f5fb', glow: '#c4b5fd80', none: '#c4b5fd00', text: '#211936', sub: '#5f5675', brand: '#6047aa', line: '#ddd6ea', panel: '#ffffff', ok: '#08775b', warn: '#94590a', bad: '#b8293f', unknown: '#6b6180', mark: '#ffffff' },
  dark: { bg: '#130e1f', glow: '#5a3fa866', none: '#130e1f00', text: '#f5efff', sub: '#b3a8c8', brand: '#c4b5fd', line: '#3a3150', panel: '#1d1630', ok: '#7fe3bd', warn: '#ffcf7a', bad: '#ff8b9d', unknown: '#b9aed0', mark: '#130e1f' }
};
const chosen = () => document.querySelector('input[name=card-style]:checked').value;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const say = (t, kind = '') => { $('status').textContent = t; $('status').dataset.kind = kind; $('status').hidden = !t; };
const note = t => { $('share-status').textContent = t; };
async function read(mint, n) {
  let r, d; try { r = await fetch('/xray/api.php', { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mint }), signal: AbortSignal.timeout(20000) }); d = await r.json().catch(() => null); }
  catch { throw Error('The check did not finish. Check your connection and try again.'); }
  if (!r.ok || !d) throw Error((r.status === 429 || r.status >= 500 ? '' : 'The ' + n + ' token: ') + (d?.error || 'The check did not finish. Please try again.'));
  return d;
}
async function run() {
  let pair; try { pair = readPair($('a').value, $('b').value); } catch (e) { say(e.message, 'bad'); $(e.box === 'second' ? 'b' : 'a').focus(); return; }
  const t = ++ticket, keys = ['go', 'example', 'swap']; for (const k of keys) $(k).disabled = true; $('go').textContent = 'Comparing…'; $('report').hidden = true; current = null; say('Reading public data for both tokens…');
  try {
    const [x, y] = await Promise.all([read(pair[0], 'first'), read(pair[1], 'second')]); if (t !== ticket) return;
    say(''); [$('a').value, $('b').value] = pair; history.replaceState(null, '', '#' + pair.join('-')); show(x, y);
  } catch (e) { if (t === ticket) say(e.message, 'bad'); }
  finally { if (t === ticket) { for (const k of keys) $(k).disabled = false; $('go').textContent = 'Compare'; } }
}
function show(x, y) {
  const c = current = compare(x, y); c.at = Math.min(x.at, y.at); $('title').textContent = c.sides[0].symbol + ' vs ' + c.sides[1].symbol;
  $('heads').replaceChildren(el('th', '', 'Check'), ...c.sides.map(s => { const h = el('th'), a = el('a', 'c-mint', s.d.mint.slice(0, 4) + '…' + s.d.mint.slice(-4)); h.scope = 'col'; a.href = '/xray/#' + s.d.mint; a.title = s.d.mint; a.setAttribute('aria-label', 'Open Token X-Ray for ' + s.d.mint); h.append(el('strong', '', s.symbol), el('span', '', s.name), a); return h; })); $('heads').firstChild.scope = 'col';
  $('rows').replaceChildren(...c.rows.map(r => { const tr = el('tr'), th = el('th', '', r.label); th.scope = 'row'; tr.append(th, ...r.cells.map(v => { const td = el('td', v.status && 'c-' + v.status); if (v.status) { const m = el('span', 'c-mark', MARK[v.status]); m.setAttribute('aria-hidden', 'true'); td.append(m); } td.append(el('span', 'c-text', v.text)); if (v.status) td.append(el('span', 'x-sr', ' (' + WORD[v.status] + ')')); return td; })); return tr; }));
  $('notes').replaceChildren(...c.notes.map(n => el('li', '', n)));
  $('time').textContent = 'Checked ' + new Date(c.at * 1000).toLocaleString() + '. Top 10 figures leave out known trading pools and launch curves unless marked. Sources: Solana public RPC, GeckoTerminal, RugCheck and Jupiter.';
  note(''); $('style-' + (document.documentElement.classList.contains('dark') ? 'dark' : 'light')).checked = true; draw();
  $('report').hidden = false; $('report').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); $('title').focus({ preventScroll: true });
}
/** The share card is drawn on this device. */
async function card(style = chosen()) {
  await document.fonts?.ready; const { sides, rows, at } = current, c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const g = c.getContext('2d'), F = 'Inter,system-ui,-apple-system,"Segoe UI",sans-serif', col = STYLES[style], X = [450, 750], W = 250;
  const text = (s, x, y, size, color, weight = 500, max = 0, min = 18) => { g.font = weight + ' ' + size + 'px ' + F; while (max && size > min && g.measureText(s).width > max) g.font = weight + ' ' + --size + 'px ' + F; if (max && g.measureText(s).width > max) { let t = [...s]; while (t.length && g.measureText(t.join('') + '…').width > max) t.pop(); s = t.join('') + '…'; } g.fillStyle = color; g.fillText(s, x, y); };
  g.fillStyle = col.bg; g.fillRect(0, 0, 1080, 1350); const gl = g.createRadialGradient(950, 60, 20, 950, 60, 760); gl.addColorStop(0, col.glow); gl.addColorStop(1, col.none); g.fillStyle = gl; g.fillRect(0, 0, 1080, 1350);
  text('ZYVORA', 70, 108, 36, col.text, 800); text('TOKEN COMPARE', 70, 146, 22, col.brand, 700);
  text(sides[0].symbol + ' vs ' + sides[1].symbol, 70, 252, 72, col.text, 800, 940, 34);
  g.beginPath(); g.roundRect(46, 300, 988, 860, 26); g.fillStyle = col.panel; g.fill(); g.strokeStyle = col.line; g.lineWidth = 2; g.stroke();
  sides.forEach((s, i) => { text(s.symbol, X[i], 356, 34, col.text, 800, W); text(s.d.mint.slice(0, 4) + '…' + s.d.mint.slice(-4), X[i], 390, 22, col.sub); });
  const list = rows.filter(r => r.label !== '24h change').slice(0, 9), step = Math.floor(740 / list.length); let y = 412;
  for (const r of list) { g.fillStyle = col.line; g.fillRect(78, y, 924, 2); const m = y + step / 2 + 11; text(r.label, 78, m, 27, col.sub, 600, 340); r.cells.forEach((v, i) => { let x = X[i]; if (v.status) { g.beginPath(); g.arc(x + 15, m - 10, 15, 0, 7); g.fillStyle = col[v.status]; g.fill(); g.textAlign = 'center'; text(MARK[v.status], x + 15, m - 3, 19, col.mark, 800); g.textAlign = 'left'; x += 42; } text(v.brief || v.text, x, m, 29, col.text, 700, W - (x - X[i])); }); y += step; }
  text('zyvoraprotocol.com/compare', 70, 1234, 32, col.brand, 700); g.textAlign = 'right'; text(new Date(at * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC', 1010, 1234, 24, col.sub); g.textAlign = 'left';
  text('Automated check of public data. Not financial advice, and not a ranking.', 70, 1286, 22, col.sub);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(Error('The card could not be created.')), 'image/png'));
}
async function draw() { const n = ++drawing; if (!current) return; try { const b = await card(); if (n !== drawing) return; const old = preview; preview = URL.createObjectURL(b); $('card-preview').src = preview; $('card-preview').hidden = false; if (old) URL.revokeObjectURL(old); } catch { $('card-preview').hidden = true; } }
const slug = s => s.symbol.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'token';
const file = b => new File([b], 'zyvora-' + slug(current.sides[0]) + '-vs-' + slug(current.sides[1]) + '-' + chosen() + '.png', { type: 'image/png' });
function save(f) { const u = URL.createObjectURL(f), a = el('a'); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 3000); }
for (const v of ['light', 'dark']) $('style-' + v).onchange = () => { note(''); draw(); };
$('form').onsubmit = e => { e.preventDefault(); run(); };
$('example').onclick = () => { [$('a').value, $('b').value] = EXAMPLES; run(); };
$('swap').onclick = () => { [$('a').value, $('b').value] = [$('b').value, $('a').value]; };
$('download').onclick = async () => { try { save(file(await card())); note('Card saved.'); } catch (e) { note(e.message); } };
$('share').onclick = async () => { try { const f = file(await card()); if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: 'ZYVORA Token Compare' }); note(''); } else { save(f); note('Your browser cannot share directly, so the card was saved. Attach it to your post.'); } } catch (e) { note(e.name === 'AbortError' ? '' : 'Sharing did not work. Use Save card instead.'); } };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText('https://zyvoraprotocol.com/compare/#' + current.sides.map(s => s.d.mint).join('-')); note('Link copied.'); } catch { note('Copy did not work. Copy the address from your browser instead.'); } };
// A shared link only fills the boxes. Nothing is looked up until the visitor presses the button.
const fill = () => { const p = readLink(location.hash); if (!p.length || (current && p.join() === current.sides.map(s => s.d.mint).join())) return; $('a').value = p[0]; $('b').value = p[1] || ''; say(p[1] ? 'Both addresses are filled in from the link. Press Compare to check them.' : 'The first token is filled in. Paste the second one, then press Compare.'); };
addEventListener('hashchange', fill); fill();
