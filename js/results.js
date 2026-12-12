/* Renders every number on the page from window.RESULTS (data/results.js). */
(function () {
  const R = window.RESULTS;
  if (!R) return;
  const col = (m) => LA.css("--" + m);
  const tip = document.getElementById("tip");
  const fmt = (x, d = 2) => (x == null ? "—" : Number(x).toFixed(d));
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const sd = (a) => { if (a.length < 2) return null; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  const sw = (m) => `<span class="swatch" style="background:${col(m)}"></span>`;
  const svgNS = "http://www.w3.org/2000/svg";

  function showTip(evt, html) {
    tip.innerHTML = html; tip.style.opacity = 1;
    const x = evt.clientX + 14, y = evt.clientY + 14;
    tip.style.left = Math.min(x, window.innerWidth - tip.offsetWidth - 10) + "px";
    tip.style.top = (y + window.scrollY) + "px";
  }
  function hideTip() { tip.style.opacity = 0; }
  function hover(el, html) {
    el.addEventListener("pointermove", (e) => showTip(e, html));
    el.addEventListener("pointerleave", hideTip);
  }
  function S(tag, attrs = {}, parent) {
    const el = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (parent) parent.appendChild(el);
    return el;
  }
  function T(parent, x, y, text, attrs = {}) { const t = S("text", { x, y, ...attrs }, parent); t.textContent = text; return t; }
  function xAxis(svg, x, y0, y1, ticks, f) {
    ticks.forEach((v) => {
      S("line", { x1: x(v), x2: x(v), y1: y0, y2: y1, stroke: "rgba(255,255,255,0.06)" }, svg);
      T(svg, x(v), y1 + 16, f(v), { "text-anchor": "middle" });
    });
  }

  /* ---------- hero stats ---------- */
  document.getElementById("hero-stats").innerHTML = R.hero.map((s) =>
    `<div class="stat"${SHOW_SRC ? ` title="Source: ${esc(s.source)}"` : ""}><div class="v">${s.v}</div><div class="l">${esc(s.l)}</div></div>`).join("");

  /* ---------- parameter bars ---------- */
  (function () {
    const P = R.params_per_layer, max = Math.max(...P.rows.map((r) => r.v));
    const el = document.getElementById("params-viz");
    el.innerHTML = P.rows.map((r) => `
      <div class="prow">
        <div class="name">${esc(r.name)}<small>${esc(r.sub)}</small></div>
        <div class="track"><div class="bar" data-w="${(100 * r.v) / max}" style="background:${col(r.m)}"></div></div>
        <div class="num">${r.v.toLocaleString("en-US")}</div>
      </div>`).join("") +
      `<p class="note">${esc(P.caption)} GT-MHA uses ${Math.round((100 * P.rows[3].v) / P.rows[0].v)}% of MHA's and ${Math.round((100 * P.rows[3].v) / P.rows[1].v)}% of GQA's. <span class="src">Source: <code>${esc(P.source)}</code></span></p>`;
    new IntersectionObserver((es, ob) => {
      if (es[0].isIntersecting) { el.querySelectorAll(".bar").forEach((b) => (b.style.width = b.dataset.w + "%")); ob.disconnect(); }
    }, { threshold: 0.4 }).observe(el);
    el.querySelectorAll(".prow").forEach((row, i) => hover(row, `<b>${esc(P.rows[i].name)}</b><div class="t-sub">${P.rows[i].v.toLocaleString("en-US")} Q/K/V parameters per layer</div>`));
  })();

  /* ---------- GLUE ---------- */
  (function () {
    const G = R.glue, el = document.getElementById("p-glue");
    el.innerHTML = `
      <div>
        <div class="card"><h3>Official GLUE test score</h3>
          <p style="margin-top:0;font-size:15px">One submission per pretraining seed (hollow dots); the bar marks the mean.</p>
          <div class="chart" id="glue-chart"></div></div>
        <div class="card" style="margin-top:20px"><h3>Summary</h3><div class="table-wrap"><table class="res">
          <thead><tr><th>Method</th><th>Attention params</th><th>GLUE validation (8 tasks)</th><th>GLUE test (official)</th></tr></thead>
          <tbody>${G.rows.map((r) => {
            const m = mean(r.test), s = sd(r.test);
            return `<tr class="${r.m === "gt" ? "ours" : ""}"><td>${sw(r.m)}${esc(r.name)}</td><td>${r.attn.toFixed(2)}M</td>
              <td>${r.val == null ? '<span class="pending">no runs</span>' : fmt(r.val)}${r.val_sd != null ? ` ± ${fmt(r.val_sd)}` : ""}${r.val_n > 1 ? ` <small>(${r.val_n} seeds)</small>` : ""}</td>
              <td>${fmt(m, r.test.length > 1 ? 2 : 1)}${s != null ? ` ± ${fmt(s)}` : ""}</td></tr>`;
          }).join("")}</tbody></table></div>
          <p class="note">${esc(G.note)} <span class="src">Sources: <code>${esc(G.sources.test)}</code>; <code>${esc(G.sources.val)}</code></span></p></div>
      </div>`;
    const W = 900, rowH = 46, top = 14, H = top + rowH * G.rows.length + 30, left = 170, right = 30;
    const x = (v) => left + ((v - 68.5) / (71 - 68.5)) * (W - left - right);
    const svg = S("svg", { viewBox: `0 0 ${W} ${H}` });
    xAxis(svg, x, top, H - 28, [68.5, 69, 69.5, 70, 70.5, 71], (v) => v.toFixed(1));
    G.rows.forEach((r, i) => {
      const y = top + rowH * i + rowH / 2, c = col(r.m), m = mean(r.test);
      T(svg, left - 12, y + 4, r.name, { "text-anchor": "end", class: "lbl" });
      if (r.test.length > 1) S("line", { x1: x(Math.min(...r.test)), x2: x(Math.max(...r.test)), y1: y, y2: y, stroke: c, "stroke-width": 2, opacity: 0.5 }, svg);
      S("rect", { x: x(m) - 1.5, y: y - 11, width: 3, height: 22, rx: 1.5, fill: c }, svg);
      r.test.forEach((v, k) => {
        const dot = S("circle", { cx: x(v), cy: y, r: 6, fill: "#0f1117", stroke: c, "stroke-width": 2 }, svg);
        const hit = S("circle", { cx: x(v), cy: y, r: 13, fill: "transparent" }, svg);
        hover(hit, `<b>${esc(r.name)}</b><div class="t-sub">pretraining seed ${42 + k}: ${v.toFixed(1)}</div>`);
      });
      T(svg, x(m), y - 15, fmt(m, r.test.length > 1 ? 2 : 1), { "text-anchor": "middle", fill: "#b4b6bf", "font-size": 11 });
    });
    document.getElementById("glue-chart").appendChild(svg);
  })();

  /* ---------- TinyStories ---------- */
  (function () {
    const D = R.tiny, el = document.getElementById("p-tiny");
    el.innerHTML = `
      <div class="card"><h3>Lowest validation loss, with 45% of MHA's attention parameters</h3>
        <div class="chart" id="tiny-chart"></div>
        <div class="table-wrap" style="margin-top:10px"><table class="res">
          <thead><tr><th>Method</th><th>Attention params</th><th>NLL</th><th>Perplexity</th><th>Seeds</th></tr></thead>
          <tbody>${D.rows.map((r) => `<tr class="${r.m === "gt" ? "ours" : ""}"><td>${sw(r.m)}${esc(r.name)}</td><td>${r.attn.toFixed(2)}M</td>
            <td class="${r.m === "gt" ? "best" : ""}">${r.nll.toFixed(4)}${r.sd != null ? ` ± ${r.sd.toFixed(4)}` : ""}</td><td>${r.ppl.toFixed(4)}</td><td>${r.seeds}</td></tr>`).join("")}</tbody>
        </table></div>
        <p class="note">${esc(D.note)} <span class="src">Source: <code>${esc(D.source)}</code></span></p>
      </div>
      <div class="card race" style="margin-top:20px" id="race"></div>`;

    const W = 900, rowH = 40, top = 30, H = top + rowH * D.rows.length + 28, nameW = 150, mid = 460;
    const xa = (v) => nameW + (v / 55) * (mid - nameW - 40);
    const xl = (v) => mid + 20 + ((v - 0.285) / (0.297 - 0.285)) * (W - mid - 40);
    const svg = S("svg", { viewBox: `0 0 ${W} ${H}` });
    T(svg, nameW, 14, "Attention parameters (M)", { class: "lbl" });
    T(svg, mid + 20, 14, "Validation loss (NLL, lower is better)", { class: "lbl" });
    [0, 10, 20, 30, 40, 50].forEach((v) => { S("line", { x1: xa(v), x2: xa(v), y1: top, y2: H - 26, stroke: "rgba(255,255,255,0.06)" }, svg); T(svg, xa(v), H - 10, v, { "text-anchor": "middle" }); });
    [0.286, 0.288, 0.290, 0.292, 0.294, 0.296].forEach((v) => { S("line", { x1: xl(v), x2: xl(v), y1: top, y2: H - 26, stroke: "rgba(255,255,255,0.06)" }, svg); T(svg, xl(v), H - 10, v.toFixed(3), { "text-anchor": "middle" }); });
    D.rows.forEach((r, i) => {
      const y = top + rowH * i + rowH / 2, c = col(r.m);
      T(svg, nameW - 12, y + 4, r.name, { "text-anchor": "end", class: "lbl" });
      const bar = S("rect", { x: xa(0), y: y - 9, width: Math.max(0, xa(r.attn) - xa(0)), height: 18, rx: 4, fill: c }, svg);
      T(svg, xa(r.attn) + 6, y + 4, r.attn.toFixed(1), { fill: "#b4b6bf" });
      hover(bar, `<b>${esc(r.name)}</b><div class="t-sub">${r.attn.toFixed(2)}M attention parameters</div>`);
      if (r.sd != null) S("line", { x1: xl(r.nll - r.sd), x2: xl(r.nll + r.sd), y1: y, y2: y, stroke: c, "stroke-width": 2 }, svg);
      S("circle", { cx: xl(r.nll), cy: y, r: 6.5, fill: c, stroke: "#0f1117", "stroke-width": 2 }, svg);
      const hit = S("circle", { cx: xl(r.nll), cy: y, r: 14, fill: "transparent" }, svg);
      hover(hit, `<b>${esc(r.name)}</b><div class="t-sub">NLL ${r.nll.toFixed(4)}${r.sd != null ? " ± " + r.sd.toFixed(4) + " (3 seeds)" : " (1 seed)"}</div>`);
      T(svg, xl(r.nll + (r.sd || 0)) + 12, y + 4, r.nll.toFixed(4), { fill: "#b4b6bf" });
    });
    document.getElementById("tiny-chart").appendChild(svg);
    window.Race && window.Race(document.getElementById("race"), D.race);
  })();

  /* ---------- FineWeb-Edu ---------- */
  (function () {
    const F = R.fineweb, el = document.getElementById("p-fineweb");
    if (!el || !F) return;     // the FineWeb-Edu panel is hidden for now (commented out in index.html)
    el.innerHTML = `
      <div class="grid-2">
        <div class="card"><h3>Validation loss during pretraining</h3><div class="chart" id="fw-chart"></div></div>
        <div class="card"><h3>1.3B-parameter decoder, FineWeb-Edu</h3><div class="table-wrap"><table class="res">
          <thead><tr><th>Method</th><th>Total params</th><th>Attention</th><th>10B</th><th>20B</th></tr></thead>
          <tbody>${F.rows.map((r) => `<tr class="${r.m === "gt" ? "ours" : ""}"><td>${sw(r.m)}${esc(r.name)}</td><td>${r.total.toFixed(1)}M</td><td>${r.attn.toFixed(1)}M</td><td>${r.l10.toFixed(3)}</td><td>${r.l20.toFixed(3)}</td></tr>`).join("")}</tbody>
        </table></div><p class="note">${esc(F.note)} <span class="src">Source: <code>${esc(F.source)}</code></span></p></div>
      </div>`;
    const W = 480, H = 300, l = 54, r = 130, t = 16, b = 34;
    const x = (v) => l + ((v - 10) / 10) * (W - l - r), y = (v) => t + ((2.76 - v) / (2.76 - 2.56)) * (H - t - b);
    const svg = S("svg", { viewBox: `0 0 ${W} ${H}` });
    [2.56, 2.60, 2.64, 2.68, 2.72, 2.76].forEach((v) => { S("line", { x1: l, x2: W - r, y1: y(v), y2: y(v), stroke: "rgba(255,255,255,0.06)" }, svg); T(svg, l - 8, y(v) + 4, v.toFixed(2), { "text-anchor": "end" }); });
    [10, 20].forEach((v) => T(svg, x(v), H - 12, v + "B tokens", { "text-anchor": "middle" }));
    const ends = F.rows.map((rw) => y(rw.l20)).sort((a, b) => a - b);
    F.rows.forEach((rw) => {
      const c = col(rw.m);
      S("line", { x1: x(10), y1: y(rw.l10), x2: x(20), y2: y(rw.l20), stroke: c, "stroke-width": 2 }, svg);
      [[10, rw.l10], [20, rw.l20]].forEach(([k, v]) => {
        S("circle", { cx: x(k), cy: y(v), r: 5, fill: c, stroke: "#0f1117", "stroke-width": 2 }, svg);
        const hit = S("circle", { cx: x(k), cy: y(v), r: 12, fill: "transparent" }, svg);
        hover(hit, `<b>${esc(rw.name)}</b><div class="t-sub">${k}B tokens: ${v.toFixed(3)}</div>`);
      });
    });
    // end labels, pushed apart so they never overlap
    const labs = F.rows.map((rw) => ({ rw, y: y(rw.l20) + 4 })).sort((p, q) => p.y - q.y);
    for (let i = 1; i < labs.length; i++) labs[i].y = Math.max(labs[i].y, labs[i - 1].y + 16);
    labs.forEach(({ rw, y: ly }) => T(svg, x(20) + 12, ly, `${rw.name} ${rw.l20.toFixed(3)}`, { class: "lbl" }));
    document.getElementById("fw-chart").appendChild(svg);
  })();

  /* ---------- X-VLA ---------- */
  (function () {
    const L = R.libero, B = R.robotwin, BH = R.robotwin_hard, el = document.getElementById("p-vla");
    el.innerHTML = `
      <div class="card"><h3>RoboTwin 2.0: success against attention size</h3>
        ${BH ? `<div class="toggle" id="rt-sets" style="margin-bottom:12px"><button class="on" data-k="easy">Easy</button><button data-k="hard">Hard <span class="preview-badge">draft</span></button></div>` : ""}
        <div class="legend">
          <span><span class="swatch" style="background:var(--gt)"></span>GT-MHA (ours)</span>
          <span><span class="swatch" style="background:var(--gqa)"></span>GQA</span>
          <span><span class="swatch" style="background:var(--collab)"></span>Collaborative MHA</span>
          <span><svg width="12" height="12" viewBox="0 0 12 12" style="margin-right:7px;vertical-align:-1px"><path d="M6 0.5 L11.5 6 L6 11.5 L0.5 6 Z" fill="#b4b6bf"/></svg>2 heads / base</span>
          <span><svg width="12" height="12" viewBox="0 0 12 12" style="margin-right:7px;vertical-align:-1px"><circle cx="6" cy="6" r="5" fill="#b4b6bf"/></svg>4 heads / base</span>
          <span><svg width="12" height="12" viewBox="0 0 12 12" style="margin-right:7px;vertical-align:-1px"><rect x="1" y="1" width="10" height="10" fill="#b4b6bf"/></svg>16 heads / base</span>
        </div>
        <div class="chart" id="rt-chart"></div>
        <p class="note" id="rt-note"></p></div>
      <div class="card" style="margin-top:20px"><h3>LIBERO: 2,000 episodes per model</h3><div class="table-wrap"><table class="res">
        <thead><tr><th>Model</th><th>Params</th><th>Success</th><th>B8 latency</th></tr></thead>
        <tbody>${L.rows.map((r) => `${r.lvl ? `<tr><td colspan="4" style="color:var(--text-3);font-size:12.5px;padding-top:16px">${esc(r.lvl)}</td></tr>` : ""}
          <tr class="${r.m === "gt" ? "ours" : ""}"><td>${sw(r.m)}${esc(r.name)}</td><td>${r.params.toFixed(1)}M</td><td>${r.succ.toFixed(2)}%</td><td>${r.b8.toFixed(1)} ms</td></tr>`).join("")}</tbody>
      </table></div><p class="note src">Source: <code>${esc(L.source)}</code></p></div>`;
    // one chart per RoboTwin setting: y range, ticks and hand-placed direct labels (px, SVG y down) per setting
    const SETS = {
      easy: { data: B, Y0: 62.2, Y1: 68.2, ticks: [63, 64, 65, 66, 67, 68], ylab: "RoboTwin success (%)",
        place: {
          "lu_h16_lr5e-6": [12, 4, "start"], lu_h16_v4: [12, 4, "start"], "lu_h4_lr5e-6": [-12, -8, "end"],
          lu_h4_v2: [-12, -8, "end"], lu_h2_v2: [12, 18, "start"],
          gqa_h16: [-12, 18, "end"], collab_h16: [12, 6, "start"], gqa_h4: [-12, 18, "end"], collab_h4: [0, 34, "middle"],
        } },
      hard: { data: BH, Y0: 24.6, Y1: 30.0, ticks: [25, 26, 27, 28, 29, 30], ylab: "RoboTwin Hard success (%)",
        place: {
          lu_h16: [12, 4, "start"], lu_h16_v4: [12, 4, "start"], lu_h4: [-12, 20, "end"], lu_h4_v2: [-12, -8, "end"],
          lu_h2_v2: [12, 18, "start"], gqa_h16: [-12, 22, "end"], collab_h16: [14, 6, "start"],
          gqa_h4: [-12, 4, "end"], collab_h4: [0, 38, "middle"],
        } },
    };
    // shift in M so bars at nearly equal sizes do not overlap (as in the paper figures): GQA/collaborative 16/b
    // (110.0M, 110.1M) and GQA 4/b, collaborative 4/b, GT-MHA 2/b (129.4M, 129.6M, 130.8M)
    const dodge = { gqa_h16: -0.7, collab_h16: 0.7, gqa_h4: -1.0 };
    function drawRT(k) {
      const cfg = SETS[k], D = cfg.data, host = document.getElementById("rt-chart");
      const W = 900, H = 430, l = 54, r = 24, t = 22, b = 46, X0 = 58, X1 = 138, Y0 = cfg.Y0, Y1 = cfg.Y1;
      const x = (v) => l + ((v - X0) / (X1 - X0)) * (W - l - r), y = (v) => t + ((Y1 - v) / (Y1 - Y0)) * (H - t - b);
      const svg = S("svg", { viewBox: `0 0 ${W} ${H}` });
      cfg.ticks.forEach((v) => { S("line", { x1: l, x2: W - r, y1: y(v), y2: y(v), stroke: "rgba(255,255,255,0.06)" }, svg); T(svg, l - 10, y(v) + 4, v, { "text-anchor": "end" }); });
      [60, 70, 80, 90, 100, 110, 120, 130].forEach((v) => T(svg, x(v), H - 22, v + "M", { "text-anchor": "middle" }));
      T(svg, (l + W - r) / 2, H - 2, "attention parameters", { "text-anchor": "middle" });
      T(svg, 14, (t + H - b) / 2, cfg.ylab, { "text-anchor": "middle", transform: `rotate(-90 14 ${(t + H - b) / 2})` });
      S("line", { x1: l, x2: W - r, y1: y(D.orig), y2: y(D.orig), stroke: col("orig"), "stroke-dasharray": "6 5", "stroke-width": 1.5 }, svg);
      T(svg, x(k === "hard" ? 66 : 60), y(D.orig) - 8, `original X-VLA ${D.orig.toFixed(1)} (${D.orig_params.toFixed(1)}M attention)`, { fill: col("orig") });
      // GT-MHA models that no smaller GT-MHA model beats
      let best = -1;
      const front = D.points.filter((p) => p.m === "gt").sort((a, c) => a.attn - c.attn).filter((p) => (p.succ > best ? ((best = p.succ), true) : false));
      if (front.length > 1) S("polyline", { points: front.map((p) => `${x(p.attn)},${y(p.succ)}`).join(" "), fill: "none", stroke: col("gt"), "stroke-width": 2.5, opacity: 0.4 }, svg);
      D.points.forEach((p) => {
        const c = col(p.m), px = x(p.attn + (dodge[p.key] || 0)), py = y(p.succ);
        S("line", { x1: px, x2: px, y1: y(p.succ - p.se), y2: y(p.succ + p.se), stroke: c, "stroke-width": 2, opacity: 0.55 }, svg);
        if (p.heads === 4) S("circle", { cx: px, cy: py, r: 7, fill: c, stroke: "#0f1117", "stroke-width": 2 }, svg);
        else if (p.heads === 2) S("path", { d: `M${px} ${py - 8.5} L${px + 8.5} ${py} L${px} ${py + 8.5} L${px - 8.5} ${py} Z`, fill: c, stroke: "#0f1117", "stroke-width": 2 }, svg);
        else S("rect", { x: px - 6.5, y: py - 6.5, width: 13, height: 13, fill: c, stroke: "#0f1117", "stroke-width": 2 }, svg);
        const hit = S("circle", { cx: px, cy: py, r: 15, fill: "transparent" }, svg);
        const dd = Math.abs(p.diff) < 0.05 ? "±0.0" : `${p.diff > 0 ? "+" : "−"}${Math.abs(p.diff).toFixed(1)}`;
        hover(hit, `<b>${esc(p.name)}</b><div class="t-sub">${p.attn}M attention · ${p.succ.toFixed(1)}% success · ${dd} ± ${p.se.toFixed(1)} vs original</div>`);
        const [dx, dy, anchor] = cfg.place[p.key] || [12, 4, "start"];
        T(svg, px + dx, py + dy, p.label, { "text-anchor": anchor, fill: "#d6d7dc", "font-size": 13 });
      });
      host.replaceChildren(svg);
      document.getElementById("rt-note").innerHTML = `${esc(D.note)} <span class="src">Source: <code>${esc(D.source)}</code>, <code>${esc(D.readme)}</code></span>`;
    }
    drawRT("easy");
    const rtSets = document.getElementById("rt-sets");
    if (rtSets) rtSets.addEventListener("click", (e) => {
      const btn = e.target.closest("button"); if (!btn) return;
      rtSets.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === btn));
      drawRT(btn.dataset.k);
    });
  })();
})();
