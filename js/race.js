/* Side-by-side story generation. Each lane streams its completion at its measured decoding rate
   (characters per second). Until rates are measured, every lane uses the same placeholder rate
   and the panel says so. */
(function () {
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

  window.Race = function (root, cfg) {
    if (!root || !cfg) return;
    const preview = cfg.status !== "final";
    root.innerHTML = `
      <h3>Story generation, side by side${preview ? '<span class="preview-badge">preview data</span>' : ""}</h3>
      <p style="margin-top:0;font-size:15px">${esc(preview ? cfg.preview_note : (cfg.note || "Same prompt, same sampling seed, streamed at each model's measured decoding speed."))}</p>
      <div class="race-prompt"><span class="k">Prompt</span>${esc(cfg.prompt)}</div>
      <div class="lanes">${cfg.lanes.map((l, i) => `
        <div class="lane ${l.m === "gt" ? "ours" : ""}">
          <div class="lane-head"><span class="who"><span class="swatch" style="background:var(--${l.m})"></span>${esc(l.name)}</span></div>
          <div class="progress"><div id="rp${i}" style="background:var(--${l.m})"></div></div>
          <div class="lane-body" id="rb${i}"></div>
          <div class="lane-foot"><span id="rc${i}">0 chars</span><span class="speed">${(l.chars_per_s || cfg.placeholder_chars_per_s).toFixed(0)} chars/s</span><span id="rt${i}">0.0 s</span></div>
        </div>`).join("")}</div>
      <div class="race-bar"><button class="chip" id="race-replay">Replay</button>
        <span class="note src" style="margin:0">Source: <code>${esc(cfg.source)}</code></span></div>`;

    const lanes = cfg.lanes.map((l, i) => ({
      ...l, rate: l.chars_per_s || cfg.placeholder_chars_per_s,
      body: root.querySelector("#rb" + i), bar: root.querySelector("#rp" + i),
      count: root.querySelector("#rc" + i), time: root.querySelector("#rt" + i),
    }));
    let start = null, raf = 0, started = false;
    function tick(now) {
      if (start == null) start = now;
      const t = (now - start) / 1000;
      let running = false;
      for (const l of lanes) {
        const n = Math.min(l.text.length, Math.floor(l.rate * t));
        const done = n >= l.text.length;
        if (!done) running = true;
        if (l.shown !== n) {
          l.body.innerHTML = esc(l.text.slice(0, n)) + (done ? "" : '<span class="cursor"></span>');
          l.body.scrollTop = l.body.scrollHeight;
          l.shown = n;
        }
        l.bar.style.width = (100 * n) / l.text.length + "%";
        l.count.textContent = `${n} chars`;
        // when finished, show the measured wall time of the real generation if there is one
        l.time.textContent = done ? `${(l.seconds || l.text.length / l.rate).toFixed(1)} s total` : `${t.toFixed(1)} s`;
        l.time.classList.toggle("done", done);
      }
      raf = running ? requestAnimationFrame(tick) : 0;
    }
    function play() { cancelAnimationFrame(raf); start = null; lanes.forEach((l) => (l.shown = -1)); raf = requestAnimationFrame(tick); }
    root.querySelector("#race-replay").addEventListener("click", play);
    new IntersectionObserver((es) => {
      if (es[0].isIntersecting && !started && root.offsetParent) { started = true; play(); }
    }, { threshold: 0.3 }).observe(root);
    // the panel may be hidden in a tab when first scrolled past; start when its tab opens
    root.closest(".panel")?.addEventListener("panel:shown", () => { if (!started) { started = true; play(); } });
  };
})();
