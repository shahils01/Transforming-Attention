/* LU playground: one head M = L diag(σ e^s) U in GL(2), its staged construction,
   its determinant / conditioning, and the attention pattern it induces on fixed toy tokens. */
(function () {
  const main = document.getElementById("pg-main");
  if (!main) return;
  const steps = [0, 1, 2, 3].map((i) => document.getElementById("pg-s" + i));
  const heat = document.getElementById("pg-heat");
  const ids = ["l", "s1", "s2", "u"];
  const sliders = Object.fromEntries(ids.map((k) => [k, document.getElementById("s-" + k)]));
  const labels = { l: "ℓ", s1: "s₁", s2: "s₂", u: "u" };
  const btnAnim = document.getElementById("pg-anim");
  const btnReset = document.getElementById("pg-reset");
  const btnSign = document.getElementById("pg-sign");
  const gt = LA.css("--gt"), orange = "#ff9f6b", aqua = "#4fd1b5";

  let sig2 = 1, orbit = !LA.reducedMotion, dirty = true;

  // fixed toy tokens: 7 queries and 7 keys in the 2-D shared head space
  const rand = LA.rng(2027);
  const tok = () => { const a = rand() * Math.PI * 2, r = 1.9 + rand() * 1.3; return [r * Math.cos(a), r * Math.sin(a)]; };
  const Q = Array.from({ length: 7 }, tok), K = Array.from({ length: 7 }, tok);

  const val = (k) => parseFloat(sliders[k].value);
  function params() { return LA.lu(val("l"), val("s1"), val("s2"), val("u"), 1, sig2); }

  function drawStage(canvas, M, opts = {}) {
    const { ctx, w, h } = LA.setup(canvas);
    ctx.clearRect(0, 0, w, h);
    const sc = Math.min(w, h) * (opts.scale ?? 0.22);
    // reference axes
    ctx.strokeStyle = LA.rgba("#ffffff", 0.07); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke();
    if (opts.ghost) LA.drawGrid(ctx, LA.I, w / 2, h / 2, sc, { color: "#ffffff", n: 6, gridAlpha: 0.08, circleAlpha: 0.25, circleWidth: 1, axes: false });
    LA.drawGrid(ctx, M, w / 2, h / 2, sc, {
      color: opts.color ?? gt, n: opts.n ?? 6, gridAlpha: opts.gridAlpha ?? 0.4, circleWidth: opts.cw ?? 2.2,
      e1: orange, e2: aqua, arrowWidth: opts.aw ?? 2, axes: opts.axes ?? true,
    });
    if (opts.tokens) {
      // keys as seen through M: points M k_j
      K.forEach(([x, y], j) => {
        const [mx, my] = LA.apply(M, x * 0.4, y * 0.4);
        ctx.fillStyle = LA.rgba("#ffffff", 0.85);
        ctx.beginPath(); ctx.arc(w / 2 + mx * sc, h / 2 - my * sc, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = LA.css("--text-3"); ctx.font = "11px " + LA.css("--mono");
        ctx.fillText("Mk" + (j + 1), w / 2 + mx * sc + 5, h / 2 - my * sc - 5);
      });
    }
  }

  function drawHeat(M) {
    const { ctx, w, h } = LA.setup(heat);
    ctx.clearRect(0, 0, w, h);
    const n = 7, pad = 30, gap = 2;
    const cw = (w - pad - 10) / n, ch = (h - pad - 6) / n;
    const lo = [21, 24, 33], hi = [140, 190, 255];
    for (let i = 0; i < n; i++) {
      const s = K.map((k) => { const mk = LA.apply(M, k[0], k[1]); return (Q[i][0] * mk[0] + Q[i][1] * mk[1]) / Math.SQRT2; });
      const m = Math.max(...s), e = s.map((v) => Math.exp(v - m)), z = e.reduce((a, b) => a + b, 0);
      e.forEach((v, j) => {
        const p = v / z, a = Math.pow(p, 0.7);
        const c = lo.map((l, q) => Math.round(l + (hi[q] - l) * a));
        ctx.fillStyle = `rgb(${c.join(",")})`;
        const x = pad + j * cw, y = pad - 6 + i * ch;
        ctx.beginPath(); ctx.roundRect(x + gap / 2, y + gap / 2, cw - gap, ch - gap, 3); ctx.fill();
      });
      ctx.fillStyle = LA.css("--text-3"); ctx.font = "11px " + LA.css("--mono");
      ctx.fillText("q" + (i + 1), 4, pad - 6 + i * ch + ch / 2 + 4);
    }
    for (let j = 0; j < n; j++) { ctx.fillText("k" + (j + 1), pad + j * cw + cw / 2 - 7, 14); }
  }

  function render() {
    const p = params(), M = p.M;
    drawStage(main, M, { ghost: true, scale: 0.27, tokens: true });
    drawStage(steps[0], LA.I, { scale: 0.24, n: 4, cw: 1.6, aw: 1.4, color: "#ffffff" });
    drawStage(steps[1], p.U, { scale: 0.24, n: 4, cw: 1.6, aw: 1.4 });
    drawStage(steps[2], p.DU, { scale: 0.24, n: 4, cw: 1.6, aw: 1.4 });
    drawStage(steps[3], M, { scale: 0.24, n: 4, cw: 1.6, aw: 1.4 });
    drawHeat(M);
    ids.forEach((k) => { document.getElementById("v-" + k).textContent = `${labels[k]} = ${val(k).toFixed(2)}`; });
    const d = LA.det(M), [a, b] = LA.svd2(M);
    document.getElementById("r-det").textContent = d.toFixed(3);
    document.getElementById("r-cond").textContent = (a / b).toFixed(2);
    document.getElementById("r-rank").textContent = "2 / 2";
    const f = (x) => (x < 0 ? "−" : "") + Math.abs(x).toFixed(2);
    document.getElementById("pg-matrix").innerHTML =
      `<span>M = L · diag(e<sup>s₁</sup>, ${sig2 < 0 ? "−" : ""}e<sup>s₂</sup>) · U =</span>
       <span class="mat"><span>${f(M[0])}</span><span>${f(M[1])}</span><span>${f(M[2])}</span><span>${f(M[3])}</span></span>`;
    btnSign.classList.toggle("on", sig2 < 0);
    dirty = false;
  }

  ids.forEach((k) => sliders[k].addEventListener("input", () => { orbit = false; btnAnim.classList.remove("on"); dirty = true; }));
  btnAnim.addEventListener("click", () => { orbit = !orbit; btnAnim.classList.toggle("on", orbit); });
  btnReset.addEventListener("click", () => {
    orbit = false; btnAnim.classList.remove("on"); sig2 = 1;
    ids.forEach((k) => (sliders[k].value = 0)); dirty = true;
  });
  btnSign.addEventListener("click", () => { sig2 = -sig2; dirty = true; });
  window.addEventListener("resize", () => (dirty = true));

  LA.animateWhenVisible(main, (t) => {
    if (orbit) {
      sliders.l.value = (1.1 * LA.wave(t * 0.7, 1)).toFixed(2);
      sliders.s1.value = (0.7 * LA.wave(t * 0.6, 2)).toFixed(2);
      sliders.s2.value = (0.7 * LA.wave(t * 0.65, 3)).toFixed(2);
      sliders.u.value = (1.1 * LA.wave(t * 0.75, 4)).toFixed(2);
      dirty = true;
    }
    if (dirty) render();
  });
  render();
})();
