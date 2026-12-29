// Home page picture: a small grey image drawn as printed dots. Decoration only.
(() => {
  const cv = document.getElementById('gate'); if (!cv) return; const g = cv.getContext('2d'), im = new Image();
  let m = [[0]]; for (let i = 0; i < 3; i++) m = [...m.map(r => [...r.map(v => 4 * v), ...r.map(v => 4 * v + 2)]), ...m.map(r => [...r.map(v => 4 * v + 3), ...r.map(v => 4 * v + 1)])];
  let v = null, w = 0, h = 0, k = 1;
  const size = () => {
    const d = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return false;
    k = Math.max(1, Math.round(d * (W > 480 ? 1.6 : 1))); cv.width = Math.round(W * d); cv.height = Math.round(H * d); w = Math.ceil(cv.width / k); h = Math.ceil(cv.height / k);
    const o = document.createElement('canvas'); o.width = w; o.height = h; const c = o.getContext('2d', { willReadFrequently: true }), s = Math.max(w / im.width, h / im.height); c.imageSmoothingQuality = 'high'; c.drawImage(im, (w - im.width * s) / 2, (h - im.height * s) / 2, im.width * s, im.height * s);
    const p = c.getImageData(0, 0, w, h).data; v = new Float32Array(w * h); for (let i = 0; i < v.length; i++) { const a = p[i * 4] / 255; v[i] = a > .965 ? 2 : (a - .5) * 1.25 + .52; } return true;
  };
  // `e` goes from 0 to 1 while the dots appear.
  const draw = e => { g.fillStyle = '#c4b5fd'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#1a0d48'; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.max(0, v[y * w + x]) + (1 - e) * 1.05 <= (m[y % 8][x % 8] + .5) / 64) g.fillRect(x * k, y * k, k, k); };
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  im.onload = () => {
    if (!size()) return; let t0 = 0, last = cv.clientWidth; const run = t => { t0 ||= t; const e = Math.min(1, (t - t0) / 1100); draw(1 - (1 - e) ** 2); if (e < 1) requestAnimationFrame(run); }; if (still) draw(1); else requestAnimationFrame(run);
    addEventListener('resize', () => { if (cv.clientWidth !== last && size()) { last = cv.clientWidth; draw(1); } });
  };
  im.src = '/gate-v1.webp';
})();
