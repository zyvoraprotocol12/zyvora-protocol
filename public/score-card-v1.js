// Wallet privacy score and its share card. Drawn on this device: no network, no storage.
// The card never contains the wallet address, balance, token names, transaction counts or times.
const LABEL = {
  'Visible history': 'Past transactions are easy to follow',
  'Visible holdings': 'Token holdings are visible',
  'Visible balance': 'SOL balance can attract scammers',
  'Time-of-day pattern': 'Activity hints at a time zone',
  'Active today': 'Can be followed in real time',
  'High frequency': 'Frequent activity leaves a clear trail'
};
export const STYLES = {
  light: { bg: '#fcfbff', glow: '#cfc2ffcc', none: '#cfc2ff00', ink: '#160c35', text: '#160c35', sub: '#5c5674', brand: '#6446b4', track: '#e4dff3', panel: '#f1edff', low: '#b3364f', fair: '#a55c0c', good: '#18735b' },
  dark: { bg: '#0d0b16', glow: '#5b3fb0aa', none: '#5b3fb000', ink: '#ffffff', text: '#ffffff', sub: '#b5b0c9', brand: '#c4b5fd', track: '#2c2740', panel: '#1a1629', low: '#ff9db0', fair: '#ffc773', good: '#7fe0bf' }
};
/** Turns the 0-100 exposure points into a privacy score where higher is better. */
export function privacyScore(report, data) {
  const score = Math.max(0, Math.min(100, 100 - report.score));
  const key = score > 70 ? 'good' : score > 40 ? 'fair' : 'low';
  return {
    score, key, level: { good: 'Good privacy', fair: 'Fair privacy', low: 'Low privacy' }[key],
    partial: !data.tokens || data.tokensComplete === false,
    reasons: [...report.factors].sort((a, b) => b.points - a.points).map(f => ({ text: LABEL[f.title] || f.title, points: f.points }))
  };
}
const RISK = { good: 'low', fair: 'medium', low: 'high' };
export const scoreHtml = p => '<div class="score-card"><div><small>Privacy score (higher is better)</small><strong>' + p.score + '<span>/100</span></strong></div><span class="risk risk-' + RISK[p.key] + '">' + p.level + '</span><div class="score-bar"><i class="bar-' + RISK[p.key] + '" style="width:' + Math.max(3, p.score) + '%"></i></div></div>' + (p.partial ? '<p>Some token data was missing, so the real score may be lower.</p>' : '');
export const cardHtml = (o = scoreCard) => '<section class="share-score" aria-labelledby="share-score-title"><div><h4 id="share-score-title">' + o.title + '</h4><p>' + o.about + '</p><fieldset><legend>Card colour</legend><label><input type="radio" name="score-style" value="light"> Light</label><label><input type="radio" name="score-style" value="dark"> Dark</label></fieldset><div class="btn-row"><button type="button" class="primary" id="score-share">Share card</button><button type="button" class="outline" id="score-save">Save card</button><button type="button" class="outline" id="score-text">Copy post text</button></div><p id="score-status" class="muted" role="status"></p></div><canvas id="score-canvas" width="1080" height="1080" role="img" aria-label="' + o.label + '"></canvas></section>';
/** Paints the shared card background and returns the drawing tools. */
export function pen(canvas, style) {
  const g = canvas.getContext('2d'), c = STYLES[style] || STYLES.light, F = 'Inter,system-ui,-apple-system,"Segoe UI",sans-serif';
  const font = (s, w) => { g.font = w + ' ' + s + 'px ' + F; };
  const text = (s, x, y, size, color, weight = 500, max = 0) => { font(size, weight); while (max && size > 18 && g.measureText(s).width > max) font(--size, weight); g.fillStyle = color; g.fillText(s, x, y); };
  g.textAlign = 'left'; g.fillStyle = c.bg; g.fillRect(0, 0, 1080, 1080);
  const glow = g.createRadialGradient(960, 60, 20, 960, 60, 760); glow.addColorStop(0, c.glow); glow.addColorStop(1, c.none); g.fillStyle = glow; g.fillRect(0, 0, 1080, 1080);
  return { g, c, font, text };
}
export function drawCard(canvas, p, style) {
  const { g, c, font, text } = pen(canvas, style);
  text('ZYVORA', 70, 104, 36, c.text, 800); text('WALLET PRIVACY SCORE', 70, 142, 22, c.brand, 700);
  const n = String(p.score); text(n, 62, 400, 250, c.ink, 800); font(250, 800); const w = g.measureText(n).width; text('/100', 62 + w + 18, 400, 64, c.sub, 700);
  const bar = (width, color) => { g.beginPath(); g.roundRect(70, 446, width, 26, 13); g.fillStyle = color; g.fill(); };
  bar(940, c.track); bar(Math.max(26, 9.4 * p.score), c[p.key]);
  text(p.level, 70, 548, 50, c[p.key], 800, 940);
  text(p.reasons.length ? 'What lowers this score' : 'Result', 70, 624, 26, c.brand, 700);
  const rows = p.reasons.length ? p.reasons.slice(0, 4) : [{ text: 'No clear giveaways in the data we checked' }]; let y = 650;
  for (const r of rows) { g.beginPath(); g.roundRect(70, y, 940, 62, 16); g.fillStyle = c.panel; g.fill(); text(r.text, 98, y + 41, 30, c.text, 600, 740); if (r.points) { g.textAlign = 'right'; text('−' + r.points, 984, y + 41, 30, c.sub, 700); g.textAlign = 'left'; } y += 72; }
  text('Check yours: zyvoraprotocol.com', 70, 998, 34, c.brand, 700, 940);
  text((p.partial ? 'Some data was missing. ' : '') + 'A simple guide from public Solana data, not a security audit.', 70, 1038, 22, c.sub, 500, 940);
}
const scoreCard = { title: 'Share this score', file: 'zyvora-privacy-score', label: 'Preview of the privacy score card', about: 'The card does not show the wallet address or balance. It is made on your device and is not uploaded.', draw: drawCard, post: p => 'My Solana wallet privacy score is ' + p.score + '/100. What is yours?\n\nhttps://zyvoraprotocol.com/#wallet-scan' };
export function mountCard(p, o = scoreCard) {
  const $ = id => document.getElementById(id), canvas = $('score-canvas'); if (!canvas) return;
  const radios = [...document.querySelectorAll('input[name="score-style"]')], style = () => radios.find(r => r.checked)?.value || 'light';
  const start = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'; for (const r of radios) { r.checked = r.value === start; r.onchange = () => { draw(); note(''); }; }
  const draw = () => o.draw(canvas, p, style()), note = t => { $('score-status').textContent = t; };
  draw(); document.fonts?.ready.then(() => { if (canvas.isConnected) draw(); });
  const file = () => new Promise((ok, no) => canvas.toBlob(b => b ? ok(new File([b], o.file + '-' + style() + '.png', { type: 'image/png' })) : no(Error('The card could not be created.')), 'image/png'));
  const save = f => { const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 3000); };
  $('score-save').onclick = async () => { try { save(await file()); note('Card saved.'); } catch (e) { note(e.message); } };
  $('score-share').onclick = async () => { try { const f = await file(); if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: 'ZYVORA Protocol' }); note(''); } else { save(f); note('Your browser cannot share directly, so the card was saved. Attach it to your post.'); } } catch (e) { note(e.name === 'AbortError' ? '' : 'Sharing did not work. Use Save card instead.'); } };
  $('score-text').onclick = async () => { try { await navigator.clipboard.writeText(o.post(p)); note('Post text copied.'); } catch { note('Copy was blocked by your browser.'); } };
}
