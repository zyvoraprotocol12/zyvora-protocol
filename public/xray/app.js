import { EXAMPLE, cleanMint, cleanText, usd, pct, age, established, analyse } from './report.js?v=4';
const $ = id => document.getElementById(id), MARK = { ok: '✓', warn: '!', bad: '✕', unknown: '?' }, WORD = { ok: 'OK', warn: 'Caution', bad: 'Red flag', unknown: 'Not checked' };
let current = null, ticket = 0, preview = '', drawing = 0;
const STYLES = {
  light: { bg: '#f7f5fb', glow: '#c4b5fd80', none: '#c4b5fd00', ink: '#211936', text: '#211936', sub: '#5f5675', brand: '#6047aa', panel: '#ffffff', privacy: '#c4b5fd40', mark: '#ffffff', ok: '#08775b', warn: '#94590a', bad: '#b8293f', unknown: '#6b6180' },
  dark: { bg: '#130e1f', glow: '#5a3fa866', none: '#130e1f00', ink: '#ffffff', text: '#f5efff', sub: '#b3a8c8', brand: '#c4b5fd', panel: '#ffffff0a', privacy: '#c4b5fd1f', mark: '#130e1f', ok: '#7fe3bd', warn: '#ffcf7a', bad: '#ff8b9d', unknown: '#b9aed0' }
};
const chosen = () => document.querySelector('input[name=card-style]:checked').value;
const pick = v => { $('style-' + v).checked = true; };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const say = (t, kind = '') => { $('status').textContent = t; $('status').dataset.kind = kind; $('status').hidden = !t; };
function list(id, items) { $(id).replaceChildren(...items.map(i => { const li = el('li', 'x-' + i.status), b = el('span', 'x-mark', MARK[i.status]), d = el('div'); b.setAttribute('aria-hidden', 'true'); d.append(el('strong', '', i.title), el('span', 'x-sr', ' (' + WORD[i.status] + ')'), el('p', '', i.text)); li.append(b, d); return li; })); }
async function run(raw) {
  let mint; try { mint = cleanMint(raw); } catch (e) { say(e.message, 'bad'); $('mint').focus(); return; }
  const t = ++ticket; $('go').disabled = $('example').disabled = true; $('go').textContent = 'Checking…'; $('report').hidden = true; current = null; say('Reading public token data…');
  try {
    const r = await fetch('/xray/api.php', { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mint }), signal: AbortSignal.timeout(20000) });
    const d = await r.json().catch(() => null); if (t !== ticket) return;
    if (!r.ok || !d) throw Error(d?.error || 'The check did not finish. Please try again.');
    say(''); show(d); $('mint').value = mint; history.replaceState(null, '', '#' + mint);
  } catch (e) { if (t === ticket) say(e.name === 'TimeoutError' || e.name === 'TypeError' ? 'The check did not finish. Check your connection and try again.' : e.message, 'bad'); }
  finally { if (t === ticket) { $('go').disabled = $('example').disabled = false; $('go').textContent = 'Run X-Ray'; } }
}
function show(d) {
  const r = analyse(d), m = d.market, symbol = cleanText(d.symbol, 12) || 'TOKEN', name = cleanText(d.name, 32) || 'Unnamed token';
  current = { d, r, symbol, name };
  $('r-symbol').textContent = '$' + symbol.replace(/^\$/, ''); $('r-name').textContent = name; $('r-mint').textContent = d.mint; $('r-compare').href = '/compare/#' + d.mint;
  $('r-level').textContent = r.level; $('verdict').dataset.tone = r.tone;
  $('r-count').textContent = [r.bad && r.bad + (r.bad > 1 ? ' red flags' : ' red flag'), r.warn && r.warn + (r.warn > 1 ? ' cautions' : ' caution'), r.unknown && r.unknown + ' not checked'].filter(Boolean).join(' · ') || 'All checks passed';
  const facts = [['Price', usd(m?.price)], ['24h change', pct(m?.change24)], ['Token value', usd(m?.value)], ['24h volume', usd(m?.volume24)], ['Holders', d.holders?.count?.toLocaleString('en-US') || 'Unknown'], ['Main pool age', established(d) ? 'Not shown' : age(m?.firstPool, Date.now() / 1000)]];
  $('facts').replaceChildren(...facts.map(([k, v]) => { const x = el('div'); x.append(el('dt', '', k), el('dd', '', v)); return x; }));
  list('checks', r.checks); list('privacy', r.privacy);
  $('r-time').textContent = 'Checked ' + new Date(d.at * 1000).toLocaleString() + (d.holders?.updated ? '. Holder data from ' + new Date(d.holders.updated).toLocaleString() : '') + '. Sources: Solana public RPC, GeckoTerminal, RugCheck and Jupiter.';
  holders(d.holders); note(''); pick(document.documentElement.classList.contains('dark') ? 'dark' : 'light'); draw();
  $('report').hidden = false; $('report').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); $('r-symbol').focus({ preventScroll: true });
}
/** Lists the largest wallets. Trading pools are left out by the server. */
function holders(h) {
  const top = h?.top || [], tags = { creator: 'Token creator', locked: 'Lock or vault' }; $('holders-box').hidden = !top.length;
  $('holders-title').textContent = 'Top ' + top.length + (top.length === 1 ? ' holder' : ' holders'); $('holders-note').textContent = 'Known trading pools and launch curves are not in this list.' + (h?.pools ? ' They hold ' + h.pools.toFixed(1) + '% of the supply.' : '');
  $('holders').replaceChildren(...top.map(w => { const li = el('li'), a = el('a', '', w.owner.slice(0, 4) + '…' + w.owner.slice(-4) + ' ↗'), left = el('span', 'x-who'); a.href = 'https://explorer.solana.com/address/' + w.owner; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = w.owner; left.append(a); if (tags[w.tag]) left.append(el('span', 'tag', tags[w.tag])); li.append(left, el('strong', '', (w.pct < 0.01 ? '<0.01' : w.pct.toFixed(2)) + '%')); return li; }));
}
/** The share card is drawn on this device. Token logos are left out because loading them would contact other servers. */
async function card(style = chosen()) {
  await document.fonts?.ready; const { d, r, symbol, name } = current, c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const g = c.getContext('2d'), F = 'Inter,system-ui,-apple-system,"Segoe UI",sans-serif', col = STYLES[style];
  const text = (s, x, y, size, color, weight = 500, max = 0) => { g.font = weight + ' ' + size + 'px ' + F; while (max && size > 18 && g.measureText(s).width > max) g.font = weight + ' ' + --size + 'px ' + F; g.fillStyle = color; g.fillText(s, x, y); };
  const box = (x, y, w, h, rad, fill, stroke) => { g.beginPath(); g.roundRect(x, y, w, h, rad); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = 2; g.stroke(); } };
  g.fillStyle = col.bg; g.fillRect(0, 0, 1080, 1350); const gl = g.createRadialGradient(950, 60, 20, 950, 60, 760); gl.addColorStop(0, col.glow); gl.addColorStop(1, col.none); g.fillStyle = gl; g.fillRect(0, 0, 1080, 1350);
  text('ZYVORA', 70, 108, 36, col.text, 800); text('TOKEN X-RAY', 70, 146, 22, col.brand, 700);
  text('$' + symbol.replace(/^\$/, ''), 70, 280, 100, col.ink, 800, 940); text(name, 70, 335, 34, col.sub, 500, 940);
  box(70, 380, 940, 120, 26, col.panel, col[r.tone]); text(r.level, 110, 456, 48, col[r.tone], 800, 560); g.textAlign = 'right'; text($('r-count').textContent, 970, 452, 26, col.text, 600, 340); g.textAlign = 'left';
  const order = { bad: 0, warn: 1, unknown: 2, ok: 3 }, rows = [...r.checks].sort((a, b) => order[a.status] - order[b.status]).slice(0, 6); let y = 575;
  for (const i of rows) { box(70, y - 38, 52, 52, 26, col[i.status]); g.textAlign = 'center'; text(MARK[i.status], 96, y - 1, 30, col.mark, 800); g.textAlign = 'left'; text(i.title, 148, y, 34, col.text, 600, 860); y += 78; }
  const pr = r.privacy[0]; box(70, 1046, 940, 100, 22, col.privacy); text('PRIVACY', 104, 1106, 24, col.brand, 800); text(pr.title, 250, 1107, 32, col.text, 600, 720);
  text(d.mint, 70, 1202, 24, col.sub, 500, 940);
  text('zyvoraprotocol.com/xray', 70, 1268, 32, col.brand, 700); g.textAlign = 'right'; text(new Date(d.at * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC', 1010, 1268, 24, col.sub); g.textAlign = 'left';
  text('Automated check of public data. Not financial advice.', 70, 1308, 22, col.sub);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(Error('The card could not be created.')), 'image/png'));
}
async function draw() { const n = ++drawing; if (!current) return; try { const b = await card(); if (n !== drawing) return; const old = preview; preview = URL.createObjectURL(b); $('card-preview').src = preview; $('card-preview').hidden = false; if (old) URL.revokeObjectURL(old); } catch { $('card-preview').hidden = true; } }
for (const v of ['light', 'dark']) $('style-' + v).onchange = () => { note(''); draw(); };
const file = b => new File([b], 'zyvora-xray-' + (current.symbol.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'token') + '-' + chosen() + '.png', { type: 'image/png' });
function save(f) { const u = URL.createObjectURL(f), a = el('a'); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 3000); }
const note = t => { $('share-status').textContent = t; };
$('form').onsubmit = e => { e.preventDefault(); run($('mint').value); };
$('example').onclick = () => { $('mint').value = EXAMPLE; run(EXAMPLE); };
$('download').onclick = async () => { try { save(file(await card())); note('Card saved.'); } catch (e) { note(e.message); } };
$('share').onclick = async () => { try { const f = file(await card()); if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: 'ZYVORA Token X-Ray' }); note(''); } else { save(f); note('Your browser cannot share directly, so the card was saved. Attach it to your post.'); } } catch (e) { note(e.name === 'AbortError' ? '' : 'Sharing did not work. Use Save card instead.'); } };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText('https://zyvoraprotocol.com/xray/#' + current.d.mint); note('Link copied.'); } catch { note('Copy did not work. Copy the address from your browser instead.'); } };
function theme(d) { document.documentElement.classList.toggle('dark', d); $('theme').textContent = d ? 'Light theme' : 'Dark theme'; $('theme').setAttribute('aria-pressed', String(d)); }
try { theme(localStorage.getItem('zyvora-theme') === 'dark'); } catch {}
$('theme').onclick = () => { const d = !document.documentElement.classList.contains('dark'); theme(d); try { localStorage.setItem('zyvora-theme', d ? 'dark' : 'light'); } catch {} };
// A shared link only fills the box. Nothing is looked up until the visitor presses the button.
const fill = () => { const h = location.hash.slice(1); if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(h) && h !== current?.d.mint) { $('mint').value = h; say('Address filled in from the link. Press Run X-Ray to check it.'); } };
addEventListener('hashchange', fill); fill();
