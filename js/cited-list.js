// Works Cited at the end of a page: every source on the site in one alphabetical MLA list.
// Built from window.SITE.cited (tools/build-data.py reads pages/works-cited.html), so the two never drift.
// Usage: <section data-cited></section>. Plain script, works when the page is opened by double-click.
(() => {
  const root = document.querySelector("[data-cited]");
  const list = window.SITE && window.SITE.cited;
  if (!root || !list || !list.length) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // The letter each entry files under (MLA ignores quotation marks and a leading "The", "A" or "An").
  const letterOf = (h) => {
    const t = h.replace(/<[^>]+>/g, "").replace(/^[“"‘'\s]+/, "").replace(/^(the|a|an)\s+/i, "");
    return (t[0] || "#").toUpperCase();
  };
  const groups = [];
  list.forEach((h) => {
    const L = letterOf(h);
    if (!groups.length || groups[groups.length - 1].L !== L) groups.push({ L, items: [] });
    groups[groups.length - 1].items.push(h);
  });

  root.classList.add("cited-end");
  root.setAttribute("aria-labelledby", "cited-end-title");
  root.innerHTML = `
    <header class="ce-head">
      <p class="ce-kicker">Sources</p>
      <h2 id="cited-end-title">Works Cited</h2>
      <p class="ce-sub"><span class="ce-count" data-n="${list.length}">${list.length}</span> sources behind this site, in MLA style.
        <a href="works-cited.html">See where each one is used</a>.</p>
      <nav class="ce-letters" aria-label="Jump to a letter">
        ${groups.map((g) => `<a href="#ce-${g.L}" data-l="${g.L}">${g.L}</a>`).join("")}
      </nav>
    </header>
    <div class="ce-body">
      ${groups.map((g) => `
        <section class="ce-group" id="ce-${g.L}" data-l="${g.L}">
          <span class="ce-letter" aria-hidden="true">${g.L}</span>
          <ol>${g.items.map((h) => `<li class="ce-item">${h}</li>`).join("")}</ol>
        </section>`).join("")}
    </div>`;

  // links open in a new tab, like the Works Cited page
  root.querySelectorAll(".ce-item a").forEach((a) => { a.target = "_blank"; a.rel = "noopener"; });

  // smooth jump from the letter strip
  root.querySelectorAll(".ce-letters a").forEach((a) => a.addEventListener("click", (e) => {
    const t = document.getElementById(a.getAttribute("href").slice(1));
    if (!t) return;
    e.preventDefault();
    t.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }));

  if (reduced || !("IntersectionObserver" in window)) { root.classList.add("ce-static"); return; }
  root.classList.add("ce-anim");

  // 1. The heading rises and the source count rolls up from 0.
  const count = root.querySelector(".ce-count");
  const head = root.querySelector(".ce-head");
  new IntersectionObserver((es, o) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    o.disconnect();
    head.classList.add("in");
    const n = +count.dataset.n, t0 = performance.now(), dur = 1400;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), ease = 1 - Math.pow(1 - k, 3);
      count.textContent = Math.round(n * ease);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }), { threshold: 0.3 }).observe(head);

  // 2. Each letter group: the big letter slides in, then its entries cascade up one after another.
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    e.target.classList.add("in");
    e.target.querySelectorAll(".ce-item").forEach((li, i) => (li.style.transitionDelay = `${120 + i * 90}ms`));
    const chip = root.querySelector(`.ce-letters a[data-l="${e.target.dataset.l}"]`);
    if (chip) chip.classList.add("seen");
  }), { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
  root.querySelectorAll(".ce-group").forEach((g) => io.observe(g));

  // 3. The letter strip marks the group you are reading.
  const live = new IntersectionObserver((es) => es.forEach((e) => {
    const chip = root.querySelector(`.ce-letters a[data-l="${e.target.dataset.l}"]`);
    if (chip) chip.classList.toggle("here", e.isIntersecting);
  }), { rootMargin: "-45% 0px -45% 0px" });
  root.querySelectorAll(".ce-group").forEach((g) => live.observe(g));
})();
