// Issue page screens.
// 1. Intro: the title, then the summary, open out of a thin horizontal line; the deck of six poster pairs deals in.
//    While the empty .ii-run strip scrolls by, the intro stays pinned and each scroll step brings the next
//    card to the front. Once every card has been seen, the deck keeps turning on its own.
// 2. The playground, the wall and the industry screen each slide up over the one before.
// Without JavaScript, or with reduced motion, everything is shown at once (ii-anim is never added).
(() => {
  const root = document.querySelector(".ii");
  if (!root) return;
  const html = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const words = [...root.querySelectorAll(".ii-title .w")];
  const caret = root.querySelector(".ii-caret");
  const lede = root.querySelector(".ii-lede");
  const arrow = root.querySelector(".ii-arrow");
  const deckEl = root.querySelector(".deck");
  const cards = [...root.querySelectorAll(".deck-card")];
  const dots = [...root.querySelectorAll(".deck-dot")];
  const run = document.querySelector(".ii-run");
  const N = cards.length;
  const mod = (n) => ((n % N) + N) % N;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------- the deck ----------
  let shown = 0, target = 0, stepping = null, ready = false;
  const posName = (k) => (k === 0 ? "0" : k === 1 ? "1" : k === 2 ? "2" : k === N - 1 ? "exit" : "back");
  function paint() {
    cards.forEach((c, i) => {
      const k = mod(i - shown);
      c.dataset.pos = posName(k);
      c.setAttribute("aria-hidden", String(k !== 0));
    });
    dots.forEach((d, i) => d.setAttribute("aria-current", String(i === mod(shown))));
  }
  // move one card at a time toward the target, so a fast scroll still reads as a sequence
  function chase() {
    if (stepping) return;
    const tick = () => {
      if (shown === target) { stepping = null; return; }
      shown += shown < target ? 1 : -1;
      paint();
      stepping = setTimeout(tick, reduced.matches ? 60 : 1150);
    };
    tick();
  }
  function goTo(k) {                 // nearest way round to card k
    let d = mod(k - shown);
    if (d > N / 2) d -= N;
    target = shown + d;
    chase();
  }

  // Scrolling through the run turns the first cards. Once scrolling has turned one, the deck keeps
  // turning on its own for as long as the page is open (it waits while the reader is scrolling it).
  let auto = null, lastK = -1, lastDrive = 0;
  // (a stuck element reports its stuck position, so measure from the strip that follows it)
  const stickStart = () => {
    let y = 0;
    for (let e = run; e; e = e.offsetParent) y += e.offsetTop;
    return y - root.offsetHeight - (parseFloat(root.style.top) || 0);
  };
  const startAuto = () => {
    if (auto || reduced.matches) return;
    auto = setInterval(() => {
      if (document.hidden || Date.now() - lastDrive < 2600) return;
      target = shown + 1; chase();
    }, 3800);
  };
  function onScroll() {
    if (!ready || !run) return;
    const p = Math.max(0, Math.min(1, (scrollY - stickStart()) / run.offsetHeight));
    const k = Math.min(N - 1, Math.floor(p * N));
    if (k === lastK) return;
    const first = lastK === -1;
    lastK = k;
    if (first && k === 0) return;          // page just opened: stay on the first card until the reader scrolls
    lastDrive = Date.now();
    goTo(k);
    startAuto();
  }
  dots.forEach((d, i) => d.addEventListener("click", () => { lastDrive = Date.now() + 3000; goTo(i); startAuto(); }));

  // ---------- intro ----------
  const startDeck = () => { ready = true; deckEl.classList.add("ready"); onScroll(); };
  const dealIn = async () => {
    paint();
    // back cards first, the front card last, each rising into place
    const order = cards.map((c, i) => i).sort((a, b) => mod(b - shown) - mod(a - shown));
    for (const i of order) {
      const pos = cards[i].dataset.pos;
      cards[i].classList.add("in");
      if (pos !== "back" && pos !== "exit") await sleep(260);
    }
  };

  if (!html.classList.contains("ii-anim")) {
    cards.forEach((c) => c.classList.add("in"));
    paint();
    startDeck();
  } else {
    let skipped = false;
    const title = root.querySelector(".ii-title");
    // A thin line draws across the middle of the element, then the text opens out of it.
    const emerge = (el) => {
      const line = document.createElement("span");
      line.className = "ii-line";
      line.setAttribute("aria-hidden", "true");
      Object.assign(line.style, { left: el.offsetLeft + "px", top: el.offsetTop + el.offsetHeight / 2 + "px", width: el.offsetWidth + "px" });
      el.parentNode.appendChild(line);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        line.classList.add("draw");
        el.classList.add("in");
        setTimeout(() => { line.classList.add("gone"); setTimeout(() => line.remove(), 1200); }, 600);
      }));
    };
    const finish = () => {
      root.querySelectorAll(".ii-line").forEach((l) => l.remove());
      title.classList.add("in");
      lede.classList.add("in");
      cards.forEach((c) => c.classList.add("in"));
      paint();
      arrow.classList.add("in");
      caret.classList.add("done");
      startDeck();
    };
    const skip = () => { if (!skipped) { skipped = true; finish(); } };
    ["keydown", "wheel", "touchmove"].forEach((t) => addEventListener(t, skip, { once: true, passive: true }));
    if (document.hidden || scrollY > 40) skip();
    else (async () => {
      await sleep(380);
      if (skipped) return;
      emerge(title);
      await sleep(1300);
      if (skipped) return;
      emerge(lede);
      await sleep(1500);
      if (skipped) return;
      await dealIn();
      if (skipped) return;
      await sleep(300);
      arrow.classList.add("in");
      setTimeout(() => caret.classList.add("done"), 1600);
      skipped = true;
      startDeck();
    })();
  }

  // ---------- stacked screens ----------
  // Intro → behind the camera → playground → wall: each screen sticks and fades as the next slides over it.
  // The wall is last and scrolls normally (it has its own 3D scene).
  const ind = document.querySelector(".ind"), pg = document.querySelector(".pg"), mag = document.querySelector(".magazine");
  const pairs = [[root, ind], [ind, pg], [pg, mag]].filter(([a, b]) => a && b);
  pairs.forEach(([a]) => a.classList.add("stack"));
  // a screen taller than the window sticks only once its bottom reaches the bottom of the window
  const place = () => pairs.forEach(([a]) => { a.style.top = Math.min(0, innerHeight - a.offsetHeight) + "px"; });
  let ticking = false;
  const update = () => {
    ticking = false;
    pairs.forEach(([a, b]) => {
      const p = Math.max(0, Math.min(1, 1 - b.getBoundingClientRect().top / innerHeight));
      const v = (reduced.matches ? p * 0.6 : p).toFixed(2);
      if (a.style.getPropertyValue("--cover") !== v) a.style.setProperty("--cover", v);   // only write when it changes
    });
    onScroll();
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener("resize", () => { place(); update(); });
  place(); update();

  // text and cards that rise in when they come into view
  // (they start as soon as they enter the screen, so no empty panel ever slides past)
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { threshold: 0, rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".pg, .ind-head, .ind-card").forEach((el) => io.observe(el));

  // arrows glide to the next screen
  document.querySelectorAll(".ii-arrow").forEach((a) => a.addEventListener("click", (e) => {
    const t = document.querySelector(a.getAttribute("href"));
    if (!t) return;
    e.preventDefault();
    let y = 0;
    for (let el = t; el; el = el.offsetParent) y += el.offsetTop;
    scrollTo({ top: y, behavior: reduced.matches ? "auto" : "smooth" });
  }));
})();
