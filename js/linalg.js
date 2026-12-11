/* Small helpers shared by the animations: 2x2 matrices, the LU chart, a seeded RNG,
   smooth periodic "noise", and HiDPI canvas setup. Matrices are [a, b, c, d] = [[a, b], [c, d]]. */
(function () {
  const LA = {};

  LA.mul = (A, B) => [
    A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3],
    A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3],
  ];
  LA.apply = (M, x, y) => [M[0] * x + M[1] * y, M[2] * x + M[3] * y];
  LA.det = (M) => M[0] * M[3] - M[1] * M[2];
  LA.I = [1, 0, 0, 1];

  /* Fixed-base LU chart: M = L diag(sigma * exp(s)) U, with L unit-lower, U unit-upper. */
  LA.lu = (l, s1, s2, u, sig1 = 1, sig2 = 1) => {
    const L = [1, 0, l, 1];
    const D = [sig1 * Math.exp(s1), 0, 0, sig2 * Math.exp(s2)];
    const U = [1, u, 0, 1];
    return { L, D, U, DU: LA.mul(D, U), M: LA.mul(L, LA.mul(D, U)) };
  };

  /* singular values of a 2x2 matrix, largest first */
  LA.svd2 = (M) => {
    const [a, b, c, d] = M;
    const s1 = a * a + b * b + c * c + d * d;
    const dt = Math.abs(a * d - b * c);
    const disc = Math.sqrt(Math.max(0, s1 * s1 / 4 - dt * dt));
    return [Math.sqrt(s1 / 2 + disc), Math.sqrt(Math.max(0, s1 / 2 - disc))];
  };

  /* mulberry32 */
  LA.rng = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* a smooth, bounded, non-repeating-looking signal in [-1, 1] */
  LA.wave = (t, k) => (
    0.55 * Math.sin(t * 0.37 + k * 1.7) +
    0.30 * Math.sin(t * 0.61 + k * 2.9 + 1.3) +
    0.15 * Math.sin(t * 1.13 + k * 0.7 + 2.1)
  );

  /* HiDPI canvas; returns the 2D context in CSS pixels */
  LA.setup = (canvas) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr; canvas.height = h * dpr;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  };

  LA.css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  LA.rgba = (hex, a) => {
    const h = hex.replace("#", "");
    const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
  };

  /* Draw the image of a unit grid (square [-1,1]^2 with n lines) and unit circle under M. */
  LA.drawGrid = (ctx, M, cx, cy, scale, opts = {}) => {
    const n = opts.n ?? 6, seg = 24;
    const color = opts.color ?? "#ffffff";
    ctx.save();
    ctx.lineWidth = opts.lineWidth ?? 1;
    ctx.strokeStyle = LA.rgba(color, opts.gridAlpha ?? 0.28);
    for (let i = 0; i <= n; i++) {
      const v = -1 + (2 * i) / n;
      for (const horiz of [true, false]) {
        ctx.beginPath();
        for (let k = 0; k <= seg; k++) {
          const w = -1 + (2 * k) / seg;
          const [x, y] = horiz ? LA.apply(M, w, v) : LA.apply(M, v, w);
          const px = cx + x * scale, py = cy - y * scale;
          k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
    }
    // unit circle image
    ctx.strokeStyle = LA.rgba(color, opts.circleAlpha ?? 0.95);
    ctx.lineWidth = opts.circleWidth ?? 2;
    ctx.beginPath();
    for (let k = 0; k <= 96; k++) {
      const a = (k / 96) * Math.PI * 2;
      const [x, y] = LA.apply(M, Math.cos(a), Math.sin(a));
      k ? ctx.lineTo(cx + x * scale, cy - y * scale) : ctx.moveTo(cx + x * scale, cy - y * scale);
    }
    ctx.stroke();
    // basis vectors
    if (opts.axes !== false) {
      const e1 = LA.apply(M, 1, 0), e2 = LA.apply(M, 0, 1);
      for (const [e, c] of [[e1, opts.e1 ?? "#ff9f6b"], [e2, opts.e2 ?? "#4fd1b5"]]) {
        LA.arrow(ctx, cx, cy, cx + e[0] * scale, cy - e[1] * scale, c, opts.arrowWidth ?? 2);
      }
    }
    ctx.restore();
  };

  LA.arrow = (ctx, x0, y0, x1, y1, color, width = 2) => {
    const a = Math.atan2(y1 - y0, x1 - x0), hl = 7 + width;
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - Math.cos(a) * hl * 0.6, y1 - Math.sin(a) * hl * 0.6); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - hl * Math.cos(a - 0.42), y1 - hl * Math.sin(a - 0.42));
    ctx.lineTo(x1 - hl * Math.cos(a + 0.42), y1 - hl * Math.sin(a + 0.42));
    ctx.closePath(); ctx.fill();
    ctx.restore();
  };

  /* run fn(t) on animation frames only while the element is on screen */
  LA.animateWhenVisible = (el, fn) => {
    let visible = false, raf = 0, t0 = performance.now();
    const loop = (now) => { fn((now - t0) / 1000); raf = visible ? requestAnimationFrame(loop) : 0; };
    new IntersectionObserver((es) => {
      visible = es[0].isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(loop);
    }).observe(el);
  };

  LA.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  window.LA = LA;

  /* Source notes (repository paths behind every number) are hidden unless the URL has ?sources. */
  window.SHOW_SRC = new URLSearchParams(location.search).has("sources");
  if (window.SHOW_SRC) document.documentElement.classList.add("show-sources");
})();
