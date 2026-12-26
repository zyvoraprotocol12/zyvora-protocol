import { cleanQuery, group, verdict, odd, money, isMint, ZYV } from './names.js?v=3';
import { cardHtml, mountCard, pen } from '/score-card-v1.js?v=2';
const $ = id => document.getElementById(id), STEP = 12;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const say = (t, kind = '') => { const s = $('status'); s.hidden = !t; s.dataset.kind = kind; s.textContent = t; };
const date = t => new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
function copyButton(mint) {
  const b = el('button', 'm-follow', 'Copy address'); b.type = 'button'; let timer;
  b.onclick = async () => { try { await navigator.clipboard.writeText(mint); b.textContent = 'Copied ✓'; } catch { b.textContent = 'Copy blocked'; } clearTimeout(timer); timer = setTimeout(() => { b.textContent = 'Copy address'; }, 2500); }; return b;
}
function item(t, g) {
  const li = el('li', t === g.self ? 'n-self' : ''), top = el('div', 'm-row'), tag = s => top.append(el('span', 'tag', s)); top.append(el('strong', 'n-symbol', t.symbol || t.name));
  if (t === g.self) tag('The one you pasted'); if (t === g.oldest) tag('Oldest found'); if (t === g.widest) tag('Most holders'); if (odd(t)) tag('Big pool, few holders'); if (t.listed) tag('On Jupiter’s verified list'); if (t.listed === null && !g.partial) tag('No details on Jupiter');
  const facts = el('p', 'm-date', ['Liquidity ' + money(t.liquidity) + (t.listed === null ? ' (not confirmed)' : ''), t.created ? 'since ' + date(t.created) : '', t.holders !== null ? t.holders.toLocaleString('en-US') + (t.holders === 1 ? ' holder' : ' holders') : ''].filter(Boolean).join(' · '));
  const acts = el('div', 'm-acts'), x = el('a', 'm-follow n-link', 'Run X-Ray ↗'); x.href = '/xray/#' + t.mint; acts.append(copyButton(t.mint), x); li.append(top, el('p', '', t.name), el('p', 'n-mint', t.mint), facts, acts); return li;
}
/** Fills a list and shows more only when asked. */
function fill(id, list, g) {
  const box = $(id), more = $(id + '-more'); let n = 0; box.replaceChildren(); $(id + '-box').hidden = !list.length;
  const next = () => { box.append(...list.slice(n, n + STEP).map(t => item(t, g))); n += STEP; more.hidden = n >= list.length; more.textContent = 'Show ' + Math.min(STEP, list.length - n) + ' more'; }; more.onclick = next; next();
}
let busy = false;
async function run() {
  if (busy) return; let q; try { q = cleanQuery($('name').value); } catch (e) { say(e.message, 'bad'); $('name').focus(); return; }
  busy = true; $('name').value = q; $('go').disabled = true; $('go').textContent = 'Checking…'; $('report').hidden = true; say('Looking for tokens with this name…');
  try {
    const r = await fetch('/same-name/api.php', { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q }), signal: AbortSignal.timeout(25000) });
    const d = await r.json().catch(() => null); if (!r.ok || !d) throw Error(d?.error || 'The check did not finish. Please try again.'); say(''); show(d);
  } catch (e) { say(['TimeoutError', 'TypeError'].includes(e.name) ? 'The check did not finish. Check your connection and try again.' : e.message, 'bad'); }
  finally { busy = false; $('go').disabled = false; $('go').textContent = 'Find tokens'; }
}
function show(d) {
  const g = group(d), v = verdict(d, g); g.partial = d.failed.includes('Jupiter');
  $('label').textContent = 'Results for “' + g.label + '”'; $('title').textContent = v.title; $('text').textContent = v.text; $('verdict').dataset.tone = v.tone;
  fill('same', g.all, g); fill('similar', g.similar, g);
  $('notes').textContent = (d.failed.length ? d.failed.join(' and ') + ' did not answer, so some tokens may be missing. ' : '') + 'This is not a full list. New tokens and tokens that have not traded can be missing, and the data can be a few minutes old.';
  $('share').hidden = !v.n && !g.similar.length; $('share').innerHTML = cardHtml(CARD); document.documentElement.dataset.theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light'; mountCard({ g, v }, CARD);
  $('report').hidden = false; $('report').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); $('title').focus({ preventScroll: true });
}
const tag = g => '$' + g.label.replace(/^\$/, '').slice(0, 24);
const CARD = {
  title: 'Share this result', file: 'zyvora-same-name', label: 'Preview of the same name card', about: 'The card shows the name and how many tokens use it. It is made on your device and is not uploaded.',
  post: ({ g, v }) => v.title + ': ' + tag(g) + '\n\nCheck the address, not the name.\n\nhttps://zyvoraprotocol.com/same-name/',
  draw(canvas, { g, v }, style) {
    const { g: x, c, font, text } = pen(canvas, style), total = g.all.length, n = String(total);
    text('ZYVORA', 70, 104, 36, c.text, 800); text('SAME NAME CHECK', 70, 142, 22, c.brand, 700); text(tag(g), 70, 260, 92, c.ink, 800, 940);
    text(n, 62, 520, 250, total > 1 ? c.fair : c.ink, 800); font(250, 800); const w = x.measureText(n).width; text(total === 1 ? 'token found' : 'tokens found', 62 + w + 24, 474, 48, c.text, 800, 900 - w); text('with this exact name', 62 + w + 24, 520, 34, c.sub, 500, 900 - w);
    const rows = [['Similar names found', String(g.similar.length)], ['Most holders', (g.widest || (total === 1 && g.all[0]))?.holders?.toLocaleString('en-US') ?? 'not known'], ['Oldest found', g.oldest ? date(g.oldest.created) : g.all[0]?.created && total === 1 ? date(g.all[0].created) : 'not known']]; let y = 590;
    for (const [a, b] of rows) { x.beginPath(); x.roundRect(70, y, 940, 72, 16); x.fillStyle = c.panel; x.fill(); text(a, 98, y + 47, 31, c.text, 600); x.textAlign = 'right'; text(b, 984, y + 47, 31, c.sub, 700); x.textAlign = 'left'; y += 84; }
    text('Check the address, not the name.', 70, 914, 44, c.ink, 800, 940); text('Try it: zyvoraprotocol.com/same-name', 70, 998, 34, c.brand, 700, 940); text('Not a full list. The same name does not prove that a token is fake.', 70, 1038, 22, c.sub, 500, 940);
  }
};
$('form').onsubmit = e => { e.preventDefault(); run(); };
$('example').onclick = () => { $('name').value = ZYV; run(); };
const fromLink = () => { const h = location.hash.slice(1); if (isMint(h)) { $('name').value = h; say('Address filled in from the link. Press Find tokens to check it.'); } };
addEventListener('hashchange', fromLink); fromLink();
