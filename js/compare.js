/* Compare section: tabbed carousel of Usually / With Storey wipes */
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
document.querySelectorAll("[data-cmp]").forEach((root) => {
  const track = root.querySelector(".cmp-track");
  const slides = [...root.querySelectorAll(".cmp-slide")];
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const prev = root.querySelector(".cmp-prev"), next = root.querySelector(".cmp-next");
  const count = root.querySelector(".cmp-count b");
  let cur = 0, raf = 0;

  const show = (i) => {
    cur = i;
    tabs.forEach((t, k) => { t.setAttribute("aria-selected", k === i); t.tabIndex = k === i ? 0 : -1; });
    slides.forEach((s, k) => s.querySelector(".cmp-handle").tabIndex = k === i ? 0 : -1);
    count.textContent = i + 1;
    prev.disabled = i === 0; next.disabled = i === slides.length - 1;
    const t = tabs[i], bar = t.parentElement;
    if (bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: t.offsetLeft - (bar.clientWidth - t.offsetWidth) / 2, behavior: reduce ? "auto" : "smooth" });
  };
  const go = (i) => {
    i = Math.max(0, Math.min(slides.length - 1, i));
    track.scrollTo({ left: slides[i].offsetLeft - track.offsetLeft, behavior: reduce ? "auto" : "smooth" });
    show(i);
  };
  track.addEventListener("scroll", () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const i = Math.round(track.scrollLeft / track.clientWidth);
      if (i !== cur && i >= 0 && i < slides.length) show(i);
    });
  }, { passive: true });
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => go(i));
    t.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (d) { e.preventDefault(); const n = (i + d + tabs.length) % tabs.length; go(n); tabs[n].focus(); }
    });
  });
  prev.addEventListener("click", () => go(cur - 1));
  next.addEventListener("click", () => go(cur + 1));
  track.addEventListener("keydown", (e) => {
    if (e.target !== track) return;
    if (e.key === "ArrowRight") { e.preventDefault(); go(cur + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(cur - 1); }
  });

  slides.forEach((s) => {
    const frame = s.querySelector(".cmp-frame"), h = s.querySelector(".cmp-handle");
    const set = (v) => {
      v = Math.max(0, Math.min(100, v));
      frame.style.setProperty("--p", v);
      h.setAttribute("aria-valuenow", Math.round(v));
      h.setAttribute("aria-valuetext", Math.round(v) + "% Usually");
    };
    const at = (e) => { const r = frame.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * 100; };
    h.addEventListener("pointerdown", (e) => { e.stopPropagation(); h.setPointerCapture(e.pointerId); frame.classList.add("is-drag"); set(at(e)); });
    h.addEventListener("pointermove", (e) => { if (h.hasPointerCapture(e.pointerId)) { e.stopPropagation(); set(at(e)); } });
    const end = (e) => { frame.classList.remove("is-drag"); if (h.hasPointerCapture(e.pointerId)) h.releasePointerCapture(e.pointerId); };
    h.addEventListener("pointerup", end); h.addEventListener("pointercancel", end);
    h.addEventListener("keydown", (e) => {
      e.stopPropagation();
      const step = e.shiftKey ? 10 : 5, v = +h.getAttribute("aria-valuenow");
      const m = { ArrowLeft: v - step, ArrowRight: v + step, Home: 0, End: 100 }[e.key];
      if (m !== undefined) { e.preventDefault(); set(m); }
    });
    set(50);
  });
  show(0);
});
