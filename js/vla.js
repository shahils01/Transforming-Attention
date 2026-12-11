/* X-VLA: synced rollout videos (when recorded) and a control-loop timeline driven by measured
   per-chunk latency. Each block is one action chunk = 10 denoising passes of the policy transformer. */
(function () {
  const R = window.RESULTS;
  if (!R) return;
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

  /* ---------- videos ---------- */
  (function () {
    const V = R.videos, pair = document.getElementById("video-pair"), tasks = document.getElementById("video-tasks");
    const badge = document.getElementById("video-badge");
    const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="5" width="15" height="14" rx="2"/><path d="M17 10l5-3v10l-5-3z"/></svg>';
    if (!V.sets || !V.sets.length) {
      pair.innerHTML = ["Original X-VLA", "GT-MHA (converted)"].map((n) =>
        `<div class="vid"><span class="label">${n}</span><div class="placeholder">${icon}<div>Rollout video not recorded yet</div></div></div>`).join("");
      return;
    }
    badge.remove();
    const note = document.getElementById("video-note"), setBar = document.getElementById("video-sets");
    const caption = document.getElementById("video-caption");
    let io = null, set = V.sets[0];
    function load(item) {
      const outcome = (ok, wins) => `<span class="outcome ${ok ? "ok" : "fail"}">${ok ? "success" : "failure"} · ${wins}/${item.of} on this task</span>`;
      pair.innerHTML = [["Original X-VLA", item.original, item.original_success, item.original_wins], ["GT-MHA (converted)", item.gt, item.gt_success, item.gt_wins]].map(([n, src, ok, wins]) =>
        `<div class="vid" style="aspect-ratio:${set.aspect}"><span class="label">${n}</span>${outcome(ok, wins)}<video src="${esc(src)}" muted playsinline preload="auto"></video></div>`).join("");
      caption.textContent = item.caption || "";
      const vids = [...pair.querySelectorAll("video")];
      // Episodes differ in length, so the clips are not time-locked: both start together, and once both have
      // finished (each holds its last frame) they restart together.
      let visible = false, timer = null;
      const restart = () => { vids.forEach((v) => { v.currentTime = 0; }); if (visible) vids.forEach((v) => v.play().catch(() => {})); };
      vids.forEach((v) => v.addEventListener("ended", () => {
        if (vids.every((x) => x.ended)) { clearTimeout(timer); timer = setTimeout(restart, 900); }
      }));
      if (io) io.disconnect();
      io = new IntersectionObserver((es) => {
        visible = es[0].isIntersecting;
        vids.forEach((v) => (visible ? (v.ended || v.play().catch(() => {})) : v.pause()));
      }, { threshold: 0.3 });
      io.observe(pair);
    }
    function showSet(s) {
      set = s;
      pair.classList.toggle("square", s.aspect === "1 / 1");
      setBar.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.k === s.key));
      tasks.innerHTML = s.items.map((it, i) => `<button class="${i ? "" : "on"}" data-i="${i}">${esc(it.task)}</button>`).join("");
      if (note) note.innerHTML = `${esc(s.note)} <span class="note src">Source: <code>${esc(s.source)}</code></span>`;
      load(s.items[0]);
    }
    setBar.innerHTML = V.sets.map((s) => `<button data-k="${s.key}">${esc(s.name)}</button>`).join("");
    setBar.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      showSet(V.sets.find((s) => s.key === b.dataset.k));
    });
    tasks.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      tasks.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      load(set.items[+b.dataset.i]);
    });
    showSet(V.sets[0]);
  })();

  /* ---------- control-loop timeline ---------- */
  (function () {
    const Lt = R.latency, canvas = document.getElementById("timeline"), bar = document.getElementById("timeline-batch");
    const text = document.getElementById("timeline-text");
    let cur = Lt.settings.find((s) => s.key === "b8fp32");
    bar.innerHTML = Lt.settings.map((s) => `<button class="${s === cur ? "on" : ""}" data-k="${s.key}">${esc(s.label)}</button>`).join("");
    const lanes = [
      { key: "orig", name: "Original X-VLA", color: LA.css("--orig") },
      { key: "compact", name: "GT-MHA, compact form", color: LA.css("--gt") },
      { key: "folded", name: "GT-MHA, folded into GQA", color: "#7fb3f0" },
    ];
    let t0 = performance.now();
    function describe() {
      const pct = (k) => ((100 * (cur[k] - cur.orig)) / cur.orig);
      const f = (v) => `${v > 0 ? "+" : "−"}${Math.abs(v).toFixed(0)}%`;
      text.innerHTML = `Each block is one action chunk: ten denoising passes through the action transformer, at the measured median latency
        (one H100, compiled). <strong>${esc(cur.label)}:</strong> original ${cur.orig} ms, GT-MHA compact ${cur.compact} ms (${f(pct("compact"))}),
        folded ${cur.folded} ms (${f(pct("folded"))}). The gain grows with batch size; at batch 1 the two forms are within a few percent of the original.
        <span class="note src">Source: <code>${esc(Lt.source)}</code></span>`;
    }
    bar.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      cur = Lt.settings.find((s) => s.key === b.dataset.k);
      bar.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      t0 = performance.now(); describe();
    });
    describe();

    function draw() {
      const { ctx, w, h } = LA.setup(canvas);
      ctx.clearRect(0, 0, w, h);
      const left = 190, right = 170, top = 26, laneH = (h - top - 26) / lanes.length;
      const windowMs = cur.orig * 10;               // ten original chunks fit the window
      const sweep = 7000;                           // real milliseconds per sweep
      const tNow = ((performance.now() - t0) % (sweep + 1200)) / sweep;
      const play = Math.min(1, tNow) * windowMs;
      const x = (ms) => left + (ms / windowMs) * (w - left - right);
      ctx.font = "12px " + LA.css("--sans");
      ctx.fillStyle = LA.css("--text-3");
      for (let k = 0; k <= 4; k++) {
        const ms = (windowMs * k) / 4;
        ctx.fillText(`${(ms / 1000).toFixed(ms < 1000 ? 2 : 1)} s`, x(ms) - 10, 16);
        ctx.fillStyle = "rgba(255,255,255,0.05)"; ctx.fillRect(x(ms), top - 4, 1, h - top - 18); ctx.fillStyle = LA.css("--text-3");
      }
      lanes.forEach((ln, i) => {
        const lat = cur[ln.key], y = top + i * laneH + 6, bh = laneH - 16;
        ctx.fillStyle = LA.css("--text-2"); ctx.font = "13px " + LA.css("--sans");
        ctx.fillText(ln.name, 12, y + bh / 2 + 4);
        let done = 0;
        for (let k = 0; k * lat < windowMs; k++) {
          const s = k * lat, e = Math.min((k + 1) * lat, windowMs);
          const filled = Math.max(0, Math.min(e, play) - s);
          if ((k + 1) * lat <= play) done++;
          ctx.fillStyle = LA.rgba(ln.color, 0.12);
          ctx.beginPath(); ctx.roundRect(x(s) + 1, y, x(e) - x(s) - 2, bh, 3); ctx.fill();
          if (filled > 0) {
            ctx.fillStyle = LA.rgba(ln.color, 0.85);
            ctx.beginPath(); ctx.roundRect(x(s) + 1, y, x(s + filled) - x(s) - 2 + (filled >= e - s ? 0 : 1), bh, 3); ctx.fill();
            // ten denoising passes
            ctx.fillStyle = "rgba(8,9,13,0.35)";
            for (let d = 1; d < 10; d++) { const dx = x(s + (lat * d) / 10); if (dx < x(s + filled)) ctx.fillRect(dx, y + 3, 1, bh - 6); }
          }
        }
        ctx.fillStyle = LA.css("--text"); ctx.font = "13px " + LA.css("--mono");
        ctx.fillText(`${String(done).padStart(2)} chunks`, w - right + 14, y + bh / 2 - 3);
        ctx.fillStyle = LA.css("--text-3"); ctx.font = "12px " + LA.css("--mono");
        ctx.fillText(`${(1000 / lat).toFixed(2)} chunks/s`, w - right + 14, y + bh / 2 + 13);
      });
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x(play), top - 6, 1.5, h - top - 14);
    }
    if (LA.reducedMotion) { t0 = performance.now() - 7000; draw(); } else LA.animateWhenVisible(canvas, draw);
  })();
})();
