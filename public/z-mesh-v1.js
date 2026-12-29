// The ZYVORA "Z" as a turning wire tube. Decoration only.
(() => {
  const box = document.querySelector('.hero-visual'); if (!box) return; const cv = document.createElement('canvas'); box.prepend(cv); const g = cv.getContext('2d');
  // Centre line: three bars of a slanted Z with rounded turns.
  const C = [[-1.02, .92], [.98, .92], [-.98, -.92], [1.02, -.92]], P = [], R = .34, N = 190, M = 34;
  const cut = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]; };
  const seg = (a, b) => { for (let i = 0; i < 60; i++) P.push([a[0] + (b[0] - a[0]) * i / 60, a[1] + (b[1] - a[1]) * i / 60]); }, turn = (a, c, b) => { for (let i = 0; i < 40; i++) { const t = i / 40, u = 1 - t; P.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); } };
  const k = .5, a1 = cut(C[1], C[0], k), a2 = cut(C[1], C[2], k), b1 = cut(C[2], C[1], k), b2 = cut(C[2], C[3], k); seg(C[0], a1); turn(a1, C[1], a2); seg(a2, b1); turn(b1, C[2], b2); seg(b2, C[3]); P.push(C[3]);
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const T = L.at(-1), pts = []; let j = 0;
  for (let i = 0; i <= N; i++) { const s = T * i / N; while (j < L.length - 2 && L[j + 1] < s) j++; const f = (s - L[j]) / (L[j + 1] - L[j]); pts.push([P[j][0] + (P[j + 1][0] - P[j][0]) * f, P[j][1] + (P[j + 1][1] - P[j][1]) * f, .42 * Math.cos(Math.PI * i / N * 2)]); }
  const ring = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)]; let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t); t = t.map(v => v / l); let n = [-t[1], t[0], 0]; l = Math.hypot(...n); n = n.map(v => v / l); const m = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]]; const r = R * Math.min(1, Math.sqrt(Math.min(i, N - i) / 7 + .02)); return Array.from({ length: M }, (_, q) => { const w = q / M * 6.28318; return [0, 1, 2].map(c => p[c] + r * (Math.cos(w) * n[c] + Math.sin(w) * m[c])); }); });
  const draw = time => {
    const W = box.clientWidth, H = box.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (cv.width !== W * d || cv.height !== H * d) { cv.width = W * d; cv.height = H * d; } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const y = Math.sin(time / 4200) * .62 - .12, x = .2 + Math.sin(time / 5600) * .13, cy = Math.cos(y), sy = Math.sin(y), cx = Math.cos(x), sx = Math.sin(x), phone = H < 320, S = Math.min(W / 3.1, (H - (phone ? 14 : 170)) / 2.62);
    const q = ring.map(r => r.map(([a, b, c]) => { const X = a * cy + c * sy, Z = c * cy - a * sy, Y = b * cx - Z * sx, z = Z * cx + b * sx, f = 4.6 / (4.6 - z); return [W / 2 + X * S * f, H / 2 - (phone ? 0 : 14) - Y * S * f, z]; }));
    const B = 7, lay = Array.from({ length: B * 2 }, () => new Path2D()); const put = (a, b, i) => { const z = (a[2] + b[2]) / 2, v = Math.max(0, Math.min(B - 1, Math.floor((z + 1.05) / 2.1 * B))); const p = lay[v + (i > N * .36 && i < N * .66 ? B : 0)]; p.moveTo(a[0], a[1]); p.lineTo(b[0], b[1]); };
    for (let i = 0; i <= N; i++) for (let m = 0; m < M; m++) { put(q[i][m], q[i][(m + 1) % M], i); if (i < N && m % 2 === 0) put(q[i][m], q[i + 1][m], i); }
    const css = getComputedStyle(document.documentElement), c1 = css.getPropertyValue('--m1'), c2 = css.getPropertyValue('--m2'); g.lineWidth = .9; for (let v = 0; v < B; v++) for (const s of [0, B]) { g.strokeStyle = s ? c2 : c1; g.globalAlpha = .12 + .76 * Math.pow(v / (B - 1), 1.5); g.stroke(lay[v + s]); } g.globalAlpha = 1;
  };
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches; let seen = true, last = 0; new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(box);
  const loop = t => { if (seen && t - last > 32) { last = t; draw(t); } requestAnimationFrame(loop); }; draw(0); if (!still) requestAnimationFrame(loop); else addEventListener('resize', () => draw(0));
})();
