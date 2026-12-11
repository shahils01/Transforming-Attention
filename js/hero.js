/* Hero: a galaxy of group orbits.

   Every star travels on an orbit of the rotation group conjugated by a slowly moving LU element P(t):
       x(θ) = P(t) · r (cos θ, sin θ),
   so when P moves, every orbit in the disk shears and stretches together. Stars are seeded along
   four spiral arms, one per base (the four colors). The disk is drawn in 3D at a fixed incline; P only shears and stretches it gently.

   Twelve heads (4 bases × 3) ride a ring in the disk. Each head is the unit circle drawn as a ring of
   starlight: the base's anchor draws it as is (M = I), and its other heads draw it under their own
   M_h(t) = L diag(e^s) U. Light flows
   from the core to each anchor, and from each anchor to the heads it generates. */
(function () {
  const canvas = document.getElementById("hero-canvas");
  if (!canvas) return;
  const BASES = ["--base-a", "--base-b", "--base-c", "--base-d"].map(LA.css);
  const CORE = "#ffe7c2";
  const COLORS = [...BASES, CORE];
  const rand = LA.rng(7);
  const gauss = () => (rand() + rand() + rand() + rand() - 2) / 0.577;
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);

  /* ---------- sprites ---------- */
  function glowSprite(hex, core = 0.9) {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, `rgba(255,255,255,${core})`);
    rg.addColorStop(0.12, LA.rgba(hex, 0.85));
    rg.addColorStop(0.4, LA.rgba(hex, 0.22));
    rg.addColorStop(1, LA.rgba(hex, 0));
    g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
    return c;
  }
  const GLOW = COLORS.map((c) => glowSprite(c));
  const CORE_GLOW = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const g = c.getContext("2d"), rg = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    rg.addColorStop(0, "rgba(255,246,228,0.95)");
    rg.addColorStop(0.08, "rgba(255,226,190,0.55)");
    rg.addColorStop(0.3, "rgba(180,140,255,0.16)");
    rg.addColorStop(0.62, "rgba(90,162,255,0.05)");
    rg.addColorStop(1, "rgba(90,162,255,0)");
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
    return c;
  })();

  const WHITE_GLOW = glowSprite("#ffffff", 1);

  /* ---------- head glyph: a compass star inside its orbit, both carried by M ----------
     Every head draws the same template (an eight-pointed star, the unit-circle orbit and a comet on it)
     under its own M, so a head's shape is the anchor's shape sheared and stretched. Within a base the
     comets share one angle, so the comet of each head sits at the image of the anchor's comet. */
  const toScreen = (M, cx, cy, sc, r, a) => {
    const [x, y] = LA.apply(M, r * Math.cos(a), r * Math.sin(a));
    return [cx + x * sc, cy - y * sc];
  };
  function starPath(ctx, M, cx, cy, sc, R, rIn, phase, tips = 4) {
    ctx.beginPath();
    for (let i = 0; i < tips; i++) {
      const a = phase + (i * 2 * Math.PI) / tips, step = (2 * Math.PI) / tips;
      const [x0, y0] = toScreen(M, cx, cy, sc, R, a);
      const [xc, yc] = toScreen(M, cx, cy, sc, rIn, a + step / 2);
      const [x1, y1] = toScreen(M, cx, cy, sc, R, a + step);
      if (!i) ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(xc, yc, x1, y1);     // a linear map carries Bezier control points exactly
    }
    ctx.closePath();
  }
  const TRAIL = 26, TRAIL_ARC = 2.4;
  function drawHead(ctx, M, cx, cy, sc, col, glow, th) {
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    // the orbit: M applied to the unit circle
    ctx.strokeStyle = LA.rgba(col, 0.22); ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let k = 0; k <= 72; k++) {
      const [x, y] = toScreen(M, cx, cy, sc, 1, (k / 72) * 2 * Math.PI);
      k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    // a comet travelling the orbit, its tail fading behind it
    for (let j = 0; j < TRAIL; j++) {
      const f = 1 - j / TRAIL;
      const [x0, y0] = toScreen(M, cx, cy, sc, 1, th - (j * TRAIL_ARC) / TRAIL);
      const [x1, y1] = toScreen(M, cx, cy, sc, 1, th - ((j + 1) * TRAIL_ARC) / TRAIL);
      ctx.strokeStyle = LA.rgba(col, 0.95 * Math.pow(f, 1.5)); ctx.lineWidth = 0.5 + 1.6 * f;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    // the star: four long points, four short ones between them
    starPath(ctx, M, cx, cy, sc, 0.42, 0.07, Math.PI / 4);
    ctx.fillStyle = LA.rgba(col, 0.16); ctx.fill();
    ctx.strokeStyle = LA.rgba(col, 0.5); ctx.lineWidth = 0.8; ctx.stroke();
    starPath(ctx, M, cx, cy, sc, 0.8, 0.11, Math.PI / 2);
    ctx.fillStyle = LA.rgba(col, 0.24); ctx.fill();
    ctx.strokeStyle = LA.rgba(col, 0.95); ctx.lineWidth = 1.1; ctx.stroke();
    // bright points: the four long tips, the star's centre and the comet's head
    const gs = Math.max(5, sc * 0.42), ts = gs * 0.32;
    for (let i = 0; i < 4; i++) {
      const [x, y] = toScreen(M, cx, cy, sc, 0.8, Math.PI / 2 + (i * Math.PI) / 2);
      ctx.drawImage(glow, x - ts, y - ts, 2 * ts, 2 * ts);
    }
    const [hx, hy] = toScreen(M, cx, cy, sc, 1, th);
    ctx.drawImage(glow, hx - gs, hy - gs, 2 * gs, 2 * gs);
    ctx.drawImage(WHITE_GLOW, cx - gs * 0.5, cy - gs * 0.5, gs, gs);
  }

  /* Alternative head glyph: a small two-armed spiral galaxy that turns slowly. Every head draws the
     same galaxy (rotated by the base's shared angle) under its own M, so the colored heads are the
     anchor's galaxy sheared and stretched. */
  const ARM_DOTS = 24, ARM_WIND = 3.4;
  const dust = Array.from({ length: 2 * ARM_DOTS }, (_, i) => [
    0.09 * Math.sin(i * 12.9898) , 0.18 * Math.sin(i * 78.233 + 1.3), 0.55 + 0.45 * Math.abs(Math.sin(i * 3.7)),
  ]);
  function drawGalaxy(ctx, M, cx, cy, sc, col, glow, th) {
    const phi = th * 0.45;
    ctx.lineCap = "round";
    // faint halo ellipse: the image of the unit circle
    ctx.strokeStyle = LA.rgba(col, 0.13); ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let k = 0; k <= 64; k++) {
      const [x, y] = toScreen(M, cx, cy, sc, 1, (k / 64) * 2 * Math.PI);
      k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    for (let arm = 0; arm < 2; arm++) {
      // the arm's spine, brightest near the core
      const N = 28;
      for (let j = 0; j < N; j++) {
        const s0 = j / N, s1 = (j + 1) / N;
        const p0 = toScreen(M, cx, cy, sc, 0.1 + 0.85 * s0, phi + arm * Math.PI + ARM_WIND * s0);
        const p1 = toScreen(M, cx, cy, sc, 0.1 + 0.85 * s1, phi + arm * Math.PI + ARM_WIND * s1);
        ctx.strokeStyle = LA.rgba(col, 0.6 * Math.pow(1 - s0, 1.3)); ctx.lineWidth = 0.4 + 1.6 * (1 - s0);
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
      }
      // stars scattered along the arm
      for (let i = 0; i < ARM_DOTS; i++) {
        const [da, dr, br] = dust[arm * ARM_DOTS + i], sArm = (i + 0.5) / ARM_DOTS;
        const r = 0.14 + 0.86 * sArm + dr * 0.35, a = phi + arm * Math.PI + ARM_WIND * sArm + da / Math.max(r, 0.2);
        const [x, y] = toScreen(M, cx, cy, sc, r, a);
        const rad = Math.max(0.4, Math.min(1.8, (0.4 + 1.1 * (1 - sArm)) * br * sc / 34));
        ctx.fillStyle = LA.rgba(i % 5 === 2 ? "#ffffff" : col, 0.35 + 0.6 * br * (1 - 0.5 * sArm));
        ctx.beginPath(); ctx.arc(x, y, rad, 0, 2 * Math.PI); ctx.fill();
      }
      // one bright star at each arm's end
      const [ex, ey] = toScreen(M, cx, cy, sc, 0.95, phi + arm * Math.PI + ARM_WIND);
      const es = Math.max(3, sc * 0.16);
      ctx.drawImage(glow, ex - es, ey - es, 2 * es, 2 * es);
    }
    // the bulge
    const bs = Math.max(5, sc * 0.5);
    ctx.drawImage(glow, cx - bs, cy - bs, 2 * bs, 2 * bs);
    ctx.drawImage(WHITE_GLOW, cx - bs * 0.45, cy - bs * 0.45, bs * 0.9, bs * 0.9);
  }

  /* Head glyph: the unit circle and its image under M, drawn as a ring of starlight. A soft glowing
     ellipse, a band of twinkling star specks scattered along it, a fainter inner ring of dust, a star at
     the centre and a comet running the ring. Every head draws the same ring (the same specks, the same
     comet angle within a base) under its own M, so each speck sits at the image of the anchor's speck. */
  const RING_SPECKS = 44, INNER_SPECKS = 18;
  const specks = Array.from({ length: RING_SPECKS + INNER_SPECKS }, (_, i) => {
    const inner = i >= RING_SPECKS, n = inner ? INNER_SPECKS : RING_SPECKS, j = inner ? i - RING_SPECKS : i;
    const h1 = Math.abs(Math.sin(i * 12.9898 + 4.1)), h2 = Math.sin(i * 78.233 + 0.7), h3 = Math.abs(Math.sin(i * 39.425 + 2.2));
    return {
      a: ((j + 0.5 * h1) * 2 * Math.PI) / n,
      r: inner ? 0.5 + 0.05 * h2 : 1 + 0.07 * h2,
      size: inner ? 0.35 + 0.35 * h3 : 0.4 + 0.9 * Math.pow(h3, 2),
      bright: !inner && h3 > 0.93,
      tw: 1.2 + 2.4 * h1, ph: 6.3 * h3,
    };
  });
  function ellipsePath(ctx, M, cx, cy, sc, r) {
    ctx.beginPath();
    for (let k = 0; k <= 80; k++) {
      const [x, y] = toScreen(M, cx, cy, sc, r, (k / 80) * 2 * Math.PI);
      k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
  }
  function drawStarRing(ctx, M, cx, cy, sc, col, glow, th) {
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    // the circle's image, glowing: wide and faint under narrow and bright
    ellipsePath(ctx, M, cx, cy, sc, 1);
    for (const [wd, al] of [[5, 0.07], [2.6, 0.16], [1.1, 0.75]]) {
      ctx.strokeStyle = LA.rgba(col, al); ctx.lineWidth = wd; ctx.stroke();
    }
    // star specks scattered along the ring, and a fainter inner ring of dust
    const ts = Math.max(1, sc / 22);
    for (const sp of specks) {
      const [x, y] = toScreen(M, cx, cy, sc, sp.r, sp.a);
      const tw = 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(th * sp.tw + sp.ph), 2);
      if (sp.bright) {
        const gs = Math.max(3, sc * 0.2) * (0.7 + 0.3 * tw);
        ctx.drawImage(glow, x - gs, y - gs, 2 * gs, 2 * gs);
      } else {
        ctx.fillStyle = LA.rgba(sp.r < 0.8 ? col : "#ffffff", (sp.r < 0.8 ? 0.45 : 0.8) * tw);
        ctx.beginPath(); ctx.arc(x, y, sp.size * ts * 0.6, 0, 2 * Math.PI); ctx.fill();
      }
    }
    // a comet running the ring, its tail fading behind it
    for (let j = 0; j < TRAIL; j++) {
      const f = 1 - j / TRAIL;
      const [x0, y0] = toScreen(M, cx, cy, sc, 1, th - (j * TRAIL_ARC) / TRAIL);
      const [x1, y1] = toScreen(M, cx, cy, sc, 1, th - ((j + 1) * TRAIL_ARC) / TRAIL);
      ctx.strokeStyle = LA.rgba(col, 0.9 * Math.pow(f, 1.6)); ctx.lineWidth = 0.6 + 1.8 * f;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    const [hx, hy] = toScreen(M, cx, cy, sc, 1, th), hs = Math.max(5, sc * 0.38);
    ctx.drawImage(glow, hx - hs, hy - hs, 2 * hs, 2 * hs);
    ctx.drawImage(WHITE_GLOW, hx - hs * 0.4, hy - hs * 0.4, hs * 0.8, hs * 0.8);
    // the star at the centre
    const cs = Math.max(4, sc * 0.3);
    ctx.drawImage(glow, cx - cs, cy - cs, 2 * cs, 2 * cs);
    ctx.drawImage(WHITE_GLOW, cx - cs * 0.45, cy - cs * 0.45, cs * 0.9, cs * 0.9);
  }
  const HEAD_GLYPH = drawStarRing;   // alternatives: drawGalaxy (spiral galaxy), drawHead (compass star)

  /* ---------- stars of the disk ---------- */
  const T = 6;                       // tail segments per star
  let N = 0, stars = [], buf = null, groups = null;
  function seed(w, h) {
    N = Math.round(Math.max(480, Math.min(1300, (w * h) / 950)));
    stars = Array.from({ length: N }, () => {
      const halo = rand() < 0.15;
      const r = 0.05 + Math.pow(rand(), 0.85) * 1.12;
      const arm = Math.floor(rand() * 4);
      const th = halo ? rand() * Math.PI * 2
        : arm * (Math.PI / 2) + 1.75 * Math.log(r / 0.05) + gauss() * (0.1 + 0.08 * r);
      const inCore = r < 0.2;
      return {
        r, th,
        c: inCore ? 4 : halo ? Math.floor(rand() * 4) : arm,
        tier: rand() < (inCore ? 0.3 : 0.13) ? 1 : 0,
        hgt: gauss() * (0.012 + (inCore ? 0.06 * (1 - r / 0.2) : 0)),
        tail: 0.1 + rand() * 0.2,
        jit: (rand() - 0.5) * 0.008,
        wind: 0.035 * Math.max(0, 1 - r),        // differential winding, bounded (breathes in and out)
        tw: 0.6 + rand() * 2.2, ph: rand() * 6.3,
      };
    });
    buf = new Float32Array(N * (T + 1) * 3);
    groups = [0, 1].map((tier) => COLORS.map((_, c) => stars.flatMap((s, i) => (s.tier === tier && s.c === c ? [i] : []))));
  }

  /* ---------- static backdrop: nebulae and a fixed starfield ---------- */
  const PAD = 40;
  let backdrop = null, bw = 0, bh = 0, twinklers = [];
  function buildBackdrop(w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = w + 2 * PAD, H = h + 2 * PAD;
    backdrop = document.createElement("canvas");
    backdrop.width = W * dpr; backdrop.height = H * dpr;
    const g = backdrop.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r2 = LA.rng(11);
    g.globalCompositeOperation = "lighter";
    const blobs = [
      [0.22, 0.38, 0.42, BASES[1], 0.09], [0.78, 0.6, 0.46, BASES[0], 0.08],
      [0.62, 0.24, 0.3, BASES[2], 0.05], [0.34, 0.74, 0.34, BASES[3], 0.05],
      [0.5, 0.5, 0.6, "#3a2c6e", 0.12],
    ];
    for (const [x, y, rr, col, a] of blobs) {
      const R = rr * Math.max(W, H), gx = x * W, gy = y * H;
      const rg = g.createRadialGradient(gx, gy, 0, gx, gy, R);
      rg.addColorStop(0, LA.rgba(col, a)); rg.addColorStop(0.5, LA.rgba(col, a * 0.35)); rg.addColorStop(1, LA.rgba(col, 0));
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
    }
    const count = Math.round((W * H) / 2600);
    for (let i = 0; i < count; i++) {
      const x = r2() * W, y = r2() * H, s = Math.pow(r2(), 3) * 1.3 + 0.35;
      const tint = r2() < 0.2 ? BASES[Math.floor(r2() * 4)] : "#ffffff";
      g.fillStyle = LA.rgba(tint, 0.18 + r2() * 0.5);
      g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
    }
    twinklers = Array.from({ length: Math.round((w * h) / 20000) }, () => ({
      x: r2() * w, y: r2() * h, s: 0.6 + r2() * 1.1, f: 0.6 + r2() * 1.8, ph: r2() * 6.3,
      col: r2() < 0.3 ? BASES[Math.floor(r2() * 4)] : "#ffffff",
    }));
    bw = w; bh = h;
  }

  /* ---------- shooting stars ---------- */
  let shots = [], nextShot = 2.5;

  const headM = (t, base, k) => {
    if (k === 0) return LA.I;
    const key = base * 3 + k;
    return LA.lu(
      0.75 * LA.wave(t * 0.9, key * 1.3), 0.45 * LA.wave(t * 0.8, key * 2.1 + 5),
      0.45 * LA.wave(t * 0.85, key * 0.7 + 9), 0.75 * LA.wave(t * 0.95, key * 1.9 + 13)
    ).M;
  };

  let last = performance.now();
  function frame(t) {
    const { ctx, w, h } = LA.setup(canvas);
    if (w !== bw || h !== bh) { buildBackdrop(w, h); if (!N) seed(w, h); }
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, w, h);
    const intro = LA.reducedMotion ? 1 : easeOut(t / 1.4);

    // backdrop with parallax
    ctx.globalAlpha = intro;
    ctx.drawImage(backdrop, -PAD, -PAD, w + 2 * PAD, h + 2 * PAD);
    ctx.globalCompositeOperation = "lighter";
    for (const s of twinklers) {
      const a = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * s.f + s.ph), 3);
      const x = s.x, y = s.y;
      ctx.fillStyle = LA.rgba(s.col, a * 0.9);
      ctx.beginPath(); ctx.arc(x, y, s.s, 0, Math.PI * 2); ctx.fill();
    }

    // the conjugating element P(t): a small, slow walk in the LU chart around a fixed pose, so the
    // orbits visibly shear and breathe while the disk keeps its incline
    const P = LA.lu(
      0.13 * LA.wave(t * 0.12, 1),
      0.12 + 0.07 * LA.wave(t * 0.1, 2),
      -0.12 + 0.07 * LA.wave(t * 0.11, 3),
      0.13 * LA.wave(t * 0.13, 4)
    ).M;

    // 3D view of the disk
    const portrait = h > w * 1.1;
    const S = portrait ? w * 0.6 : Math.hypot(w, h) * 0.4, cx = w / 2, cy = h * 0.53, F = 2.8;
    const tilt = portrait ? 0.45 : 0.74, yaw = 0;
    const roll = portrait ? -0.16 : -0.3;           // fixed incline: the disk descends to the right
    const cR = Math.cos(roll), sR = Math.sin(roll);
    const cT = Math.cos(tilt), sT = Math.sin(tilt), cY = Math.cos(yaw), sY = Math.sin(yaw);
    const project = (u, v, z, out, o) => {
      const Y = v * cT - z * sT, Z = v * sT + z * cT;
      const X2 = u * cY + Z * sY, Z2 = -u * sY + Z * cY, k = F / (F + Z2);
      const xs = X2 * k, ys = Y * k;
      out[o] = cx + (xs * cR - ys * sR) * S; out[o + 1] = cy - (xs * sR + ys * cR) * S; out[o + 2] = k;
    };
    const tmp = new Float32Array(3);

    // stars
    const breathe = (1 - Math.cos(t * 0.05)) / 0.05;
    for (let i = 0; i < N; i++) {
      const s = stars[i];
      const e = LA.reducedMotion ? 1 : easeOut((t - 0.15 - 0.55 * s.r) / 1.6);
      const r = s.r * (0.08 + 0.92 * e);
      const th0 = s.th + (0.055 + s.jit) * t + s.wind * breathe + (1 - e) * 2.6;
      const o = i * (T + 1) * 3;
      for (let k = 0; k <= T; k++) {
        const th = th0 - (s.tail * k) / T;
        const [u, v] = LA.apply(P, r * Math.cos(th), r * Math.sin(th));
        project(u, v, s.hgt, buf, o + k * 3);
      }
    }
    ctx.globalAlpha = intro;
    ctx.lineCap = "round";
    for (const tier of [0, 1]) {
      ctx.lineWidth = tier ? 1.5 : 0.85;
      for (let c = 0; c < COLORS.length; c++) {
        const idx = groups[tier][c];
        if (!idx.length) continue;
        for (let k = 0; k < T; k++) {
          ctx.strokeStyle = LA.rgba(COLORS[c], (tier ? 0.8 : 0.46) * Math.pow(1 - k / T, 1.5));
          ctx.beginPath();
          for (const i of idx) {
            const o = i * (T + 1) * 3 + k * 3;
            ctx.moveTo(buf[o], buf[o + 1]); ctx.lineTo(buf[o + 3], buf[o + 4]);
          }
          ctx.stroke();
        }
      }
      if (tier) {           // bright stars: twinkling glow at the head
        for (let c = 0; c < COLORS.length; c++) for (const i of groups[1][c]) {
          const o = i * (T + 1) * 3, sz = 5.5 * buf[o + 2] * (c === 4 ? 1.3 : 1);
          ctx.globalAlpha = intro * 0.7;
          ctx.drawImage(GLOW[c], buf[o] - sz, buf[o + 1] - sz, 2 * sz, 2 * sz);
        }
        ctx.globalAlpha = intro;
      }
    }
    ctx.globalAlpha = 1;

    // the core
    project(0, 0, 0, tmp, 0);
    const [ox, oy] = tmp, coreR = S * 0.34 * (0.85 + 0.15 * Math.sin(t * 0.9));
    ctx.globalAlpha = 0.75 * intro;
    ctx.drawImage(CORE_GLOW, ox - coreR, oy - coreR * 0.75, 2 * coreR, 1.5 * coreR);
    ctx.globalAlpha = 1;

    // shooting stars
    if (!LA.reducedMotion && t > nextShot) {
      const ang = Math.PI * (0.83 + rand() * 0.1);
      shots.push({ x: w * (0.3 + rand() * 0.7), y: h * rand() * 0.3, dx: Math.cos(ang), dy: Math.sin(ang), t0: t, life: 0.9 + rand() * 0.5 });
      nextShot = t + 4 + rand() * 6;
    }
    shots = shots.filter((s) => t - s.t0 < s.life);
    for (const s of shots) {
      const p = (t - s.t0) / s.life, d = p * 900 * s.life, len = 160 * Math.sin(Math.PI * p);
      const hx = s.x + s.dx * d, hy = s.y + s.dy * d;
      const lg = ctx.createLinearGradient(hx, hy, hx - s.dx * len, hy - s.dy * len);
      lg.addColorStop(0, `rgba(255,255,255,${0.85 * Math.sin(Math.PI * p)})`); lg.addColorStop(1, "rgba(160,190,255,0)");
      ctx.strokeStyle = lg; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - s.dx * len, hy - s.dy * len); ctx.stroke();
    }

    // the ring of heads, with light flowing from the core to each anchor and on to its heads
    const ringR = 0.74, rot = LA.reducedMotion ? 0 : t * 0.035;
    const headsIn = LA.reducedMotion ? 1 : easeOut((t - 1.1) / 1.2);
    const glyph = Math.max(15, Math.min(30, w / 52));
    for (let b = 0; b < 4; b++) {
      const col = BASES[b], pts = [];
      for (let k = 0; k < 3; k++) {
        const ang = rot + b * (Math.PI / 2) + Math.PI / 4 + (k - 1) * 0.2;
        const [u, v] = LA.apply(P, ringR * Math.cos(ang), ringR * Math.sin(ang));
        project(u, v, 0, tmp, 0); pts.push([tmp[0], tmp[1], tmp[2]]);
      }
      ctx.globalAlpha = headsIn;
      ctx.setLineDash([2, 9]); ctx.lineDashOffset = -t * 34; ctx.lineWidth = 1.2;
      const lg = ctx.createLinearGradient(ox, oy, pts[1][0], pts[1][1]);
      lg.addColorStop(0, LA.rgba(col, 0)); lg.addColorStop(1, LA.rgba(col, 0.55));
      ctx.strokeStyle = lg;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(pts[1][0], pts[1][1]); ctx.stroke();
      ctx.setLineDash([2, 6]); ctx.strokeStyle = LA.rgba(col, 0.45);
      ctx.beginPath(); ctx.moveTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[0][0], pts[0][1]);
      ctx.moveTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]); ctx.stroke();
      ctx.setLineDash([]);
      const th = LA.reducedMotion ? 0.8 + b : t * 1.1 + b * 1.6;
      for (let k = 0; k < 3; k++) {
        const [px, py, depth] = pts[k], g = glyph * depth * (0.6 + 0.4 * headsIn);
        const halo = g * 2.1;
        ctx.globalAlpha = headsIn * 0.4;
        ctx.drawImage(GLOW[b], px - halo, py - halo, 2 * halo, 2 * halo);
        ctx.globalAlpha = headsIn;
        const anchor = k === 1;
        HEAD_GLYPH(ctx, headM(LA.reducedMotion ? 3 : t, b, anchor ? 0 : k === 0 ? 1 : 2), px, py, g * 0.68,
          anchor ? "#ffffff" : col, anchor ? WHITE_GLOW : GLOW[b], th);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  if (LA.reducedMotion) {
    const still = () => frame(40);
    still(); window.addEventListener("resize", still);
  } else LA.animateWhenVisible(canvas, frame);
})();
