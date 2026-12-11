/* Page behaviour: nav background, reveal-on-scroll, result tabs, conversion pipeline, BibTeX copy. */
(function () {
  const nav = document.getElementById("nav");
  const onScroll = () => nav.classList.toggle("solid", window.scrollY > 40);
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  const tabs = document.getElementById("result-tabs");
  tabs.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    tabs.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    document.querySelectorAll("#results .panel").forEach((p) => {
      const on = p.id === b.dataset.panel;
      p.classList.toggle("on", on);
      if (on) p.dispatchEvent(new Event("panel:shown"));
    });
  });

  // light the conversion stages one after another when the pipeline scrolls into view
  const pipe = document.getElementById("pipeline");
  new IntersectionObserver((es, ob) => {
    if (!es[0].isIntersecting) return;
    ob.disconnect();
    pipe.querySelectorAll(".stage").forEach((s, i) => setTimeout(() => s.classList.add("lit"), 250 + i * 420));
  }, { threshold: 0.5 }).observe(pipe);

  // Paper and Code are not public yet: a click shows a short "coming soon" note under the button
  const pop = document.getElementById("soon-pop");
  let popTimer = 0;
  document.querySelectorAll(".btn.soon").forEach((btn) => btn.addEventListener("click", (e) => {
    e.preventDefault();
    const r = btn.getBoundingClientRect();
    pop.textContent = btn.dataset.soon;
    pop.style.left = `${r.left + r.width / 2 + window.scrollX}px`;
    pop.style.top = `${r.bottom + 10 + window.scrollY}px`;
    pop.classList.add("on");
    clearTimeout(popTimer); popTimer = setTimeout(() => pop.classList.remove("on"), 2200);
  }));

  document.getElementById("copy-bib").addEventListener("click", async (e) => {
    const text = document.getElementById("bib").innerText.replace(/^Copy\s*/, "");
    try { await navigator.clipboard.writeText(text); e.target.textContent = "Copied"; } catch { e.target.textContent = "Select and copy"; }
    setTimeout(() => (e.target.textContent = "Copy"), 1600);
  });
})();
