// Issue page, "Behind the camera": each big number counts up once its card comes into view.
// (js/issue-intro.js adds the "in" class that draws the charts.) Reduced motion shows the final numbers.
// Quotes: each word is wrapped so it can fade up in order; the name and photo follow the last word.
(() => {
  if (!document.documentElement.classList.contains("ii-anim")) return;
  document.querySelectorAll(".ind-quote blockquote p").forEach((p) => {
    let n = 0;
    const walk = (node) => [...node.childNodes].forEach((c) => {
      if (c.nodeType === 3) {
        const frag = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          const w = document.createElement("span");
          w.className = "qw"; w.style.setProperty("--w", Math.min(n++, 60)); w.textContent = part;
          frag.appendChild(w);
        });
        c.replaceWith(frag);
      } else if (c.nodeType === 1) walk(c);
    });
    walk(p);
    p.closest(".ind-quote").style.setProperty("--after", (0.45 + Math.min(n, 60) * 0.024).toFixed(2) + "s");
  });
})();

(() => {
  if (!document.documentElement.classList.contains("ii-anim")) return;
  const nums = [...document.querySelectorAll(".ind-num[data-count]")].filter((n) => n.dataset.count);
  const run = (el) => {
    const end = parseFloat(el.dataset.count), dec = (el.dataset.count.split(".")[1] || "").length;
    const suffix = el.textContent.replace(/^[\d.,\s]+/, "");
    const t0 = performance.now(), dur = 1400;
    const frame = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = (end * e).toFixed(dec) + suffix;
      if (k < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { run(e.target); io.unobserve(e.target); }
  }), { threshold: 0.6 });
  nums.forEach((n) => io.observe(n));
})();

// Quotes, one at a time: while the .qs block scrolls by, its stage stays pinned and the scroll
// position picks which quote is on screen. Earlier ones lift away, later ones wait below.
(() => {
  const qs = document.querySelector(".qs");
  if (!qs) return;
  const items = [...qs.querySelectorAll(".ind-quote")];
  if (!document.documentElement.classList.contains("ii-anim")) { items.forEach((q) => q.classList.add("in")); return; }
  const count = qs.querySelector(".qs-count b"), dots = [...qs.querySelectorAll(".qs-dots i")];
  let cur = -1, ticking = false;
  const show = (k) => {
    if (k === cur) return;
    cur = k;
    items.forEach((q, i) => { q.classList.toggle("in", i === k); q.classList.toggle("past", i < k); });
    dots.forEach((d, i) => d.classList.toggle("on", i === k));
    if (count) count.textContent = Math.max(1, k + 1);
  };
  const update = () => {
    ticking = false;
    const r = qs.getBoundingClientRect();
    const span = qs.offsetHeight - innerHeight;
    if (r.top > innerHeight * 0.35) { show(-1); return; }   // not there yet: the first quote waits to animate in
    const p = Math.max(0, Math.min(0.999, -r.top / span));
    show(Math.floor(p * items.length));
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener("resize", update);
  update();
})();
