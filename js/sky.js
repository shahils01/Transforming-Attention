/* The starfield behind the whole page: two tiled layers of stars and faint nebulae that drift
   with the scroll at different speeds (parallax), plus a few slowly twinkling stars.
   Fixed to the viewport, behind every section; the hero draws its own galaxy on top. */
(function () {
  const canvas = document.getElementById("sky");
  if (!canvas || !window.LA) return;
  const BASES = ["--base-a", "--base-b", "--base-c", "--base-d"].map(LA.css);
  const LAYERS = [{ speed: 0.06, density: 1 / 3600, size: 0.9, nebula: true }, { speed: 0.16, density: 1 / 9000, size: 1.35, nebula: false }];
  let tiles = [], twinklers = [], tw = 0, th = 0, dpr = 1;

  function build(w, h) {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    tw = w; th = h;
    const rand = LA.rng(29);
    tiles = LAYERS.map((L) => {
      const c = document.createElement("canvas");
      c.width = w * dpr; c.height = h * dpr;
      const g = c.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.globalCompositeOperation = "lighter";
      if (L.nebula) {               // faint nebulae, drawn three times so the tile wraps without a seam
        const blobs = [[0.15, 0.3, 0.5, BASES[1], 0.05], [0.85, 0.75, 0.55, BASES[0], 0.045], [0.6, 0.1, 0.35, BASES[2], 0.03], [0.3, 0.85, 0.35, BASES[3], 0.025]];
        for (const [bx, by, br, col, a] of blobs) for (const dy of [-h, 0, h]) {
          const R = br * Math.max(w, h), gx = bx * w, gy = by * h + dy;
          const rg = g.createRadialGradient(gx, gy, 0, gx, gy, R);
          rg.addColorStop(0, LA.rgba(col, a)); rg.addColorStop(0.5, LA.rgba(col, a * 0.35)); rg.addColorStop(1, LA.rgba(col, 0));
          g.fillStyle = rg; g.fillRect(0, 0, w, h);
        }
      }
      const n = Math.round(w * h * L.density);
      for (let i = 0; i < n; i++) {
        const x = rand() * w, y = rand() * h, s = (Math.pow(rand(), 3) * 1.1 + 0.3) * L.size;
        const tint = rand() < 0.2 ? BASES[Math.floor(rand() * 4)] : "#ffffff";
        g.fillStyle = LA.rgba(tint, 0.15 + rand() * 0.45);
        g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
      }
      return { c, speed: L.speed };
    });
    twinklers = Array.from({ length: Math.round((w * h) / 26000) }, () => ({
      x: rand() * w, y: rand() * h, s: 0.7 + rand() * 0.9, f: 0.4 + rand() * 1.2, ph: rand() * 6.3,
      col: rand() < 0.3 ? BASES[Math.floor(rand() * 4)] : "#ffffff",
    }));
  }

  const wrap = (v, m) => ((v % m) + m) % m;
  function frame(now) {
    const { ctx, w, h } = LA.setup(canvas);
    if (w !== tw || h !== th) build(w, h);
    ctx.clearRect(0, 0, w, h);
    const sy = window.scrollY, t = now / 1000;
    for (const L of tiles) {
      const off = wrap(-sy * L.speed, h);
      ctx.drawImage(L.c, 0, off, w, h);
      ctx.drawImage(L.c, 0, off - h, w, h);
    }
    ctx.globalCompositeOperation = "lighter";
    const off = -sy * LAYERS[1].speed;
    for (const s of twinklers) {
      const a = LA.reducedMotion ? 0.5 : 0.15 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * s.f + s.ph), 3);
      ctx.fillStyle = LA.rgba(s.col, a);
      ctx.beginPath(); ctx.arc(s.x, wrap(s.y + off, h), s.s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    if (!LA.reducedMotion) requestAnimationFrame(frame);
  }

  if (LA.reducedMotion) {
    const draw = () => frame(0);
    draw(); window.addEventListener("scroll", draw, { passive: true }); window.addEventListener("resize", draw);
  } else requestAnimationFrame(frame);
})();
