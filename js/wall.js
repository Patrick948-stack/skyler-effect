// Issue page: a ring of show pages (from data/wall.json) seen from the inside, turning on its own.
// Scroll speeds it up; scroll up reverses it. Hover (desktop) or tap (phone) lifts a page out
// and enlarges it to ~85% of the screen height. A second click zooms it to the full screen width
// (scroll or drag to move around; pinch works on phones). No text is added to the pages.
// Reduced motion and small phones get a plain grid of the same pages, tap to enlarge.

(async () => {
  const wall = document.getElementById("wall");
  const stage = document.getElementById("wall-stage");
  const ring = document.getElementById("ring");
  const grid = document.getElementById("grid");
  const viewer = document.getElementById("viewer");
  const backdrop = document.getElementById("viewer-backdrop");
  const vPage = document.getElementById("viewer-page");
  const vImg = document.getElementById("viewer-img");
  const vClose = document.getElementById("viewer-close");
  const vZoom = document.getElementById("viewer-zoom");

  const items = window.SITE && window.SITE.wall;
  if (!items) {
    grid.hidden = false;
    grid.innerHTML = `<p class="load-error">data/site-data.js is missing. Run <code>python3 tools/build-data.py</code>.</p>`;
    return;
  }
  const src = (p) => "../" + p;
  const RATIO = 1100 / 830; // page width / height (landscape pages from pdfs/antiheroes.pdf)

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const small = window.matchMedia("(max-width: 480px)");
  const hoverable = window.matchMedia("(hover: hover) and (pointer: fine)");

  // ---------- grid ----------
  grid.innerHTML = items.map((it, i) => `
    <button class="grid-item" data-i="${i}"><img src="${src(it.thumb)}" alt="${it.alt.replace(/"/g, "&quot;")}" loading="lazy"></button>`).join("");
  const gridEls = [...grid.querySelectorAll(".grid-item")];
  gridEls.forEach((el, i) => el.addEventListener("click", () => open(i, el)));

  // ---------- ring ----------
  // With fewer than 14 pages the set repeats so the ring stays full; copies are hidden from Tab and screen readers.
  const COPIES = Math.max(1, Math.ceil(14 / items.length));
  const slots = [];
  for (let c = 0; c < COPIES; c++) items.forEach((it, i) => slots.push({ i, copy: c }));
  const N = slots.length, STEP = 360 / N;

  ring.innerHTML = slots.map((s) => {
    const it = items[s.i];
    return `<button class="page" data-i="${s.i}" ${s.copy ? 'tabindex="-1" aria-hidden="true"' : ""}>
      <img src="${src(it.thumb)}" alt="${s.copy ? "" : it.alt.replace(/"/g, "&quot;")}" draggable="false">
    </button>`;
  }).join("");
  const els = [...ring.querySelectorAll(".page")];

  let W = 240, H = W / RATIO, PERSP = 900, R = 1050, CENTER = 180;
  function measure() {
    const k = Math.max(150, Math.min(300, stage.clientWidth * 0.2)) / 240;   // overall scale of the scene
    W = 270 * k;                         // landscape pages are a little wider than the old portrait ones
    H = W / RATIO;
    PERSP = 900 * k; CENTER = 180 * k;
    // widen the ring if needed so the pages never overlap (about 12% gap between neighbours)
    R = Math.max(1050 * k, (N * W * 1.12) / (2 * Math.PI));
    stage.style.perspective = `${PERSP}px`;
    els.forEach((el) => {
      el.style.width = `${W}px`; el.style.height = `${H}px`;
      el.style.margin = `${-H / 2}px 0 0 ${-W / 2}px`;
    });
  }

  let angle = 0, dir = 1, kick = 0, vel = 0, hold = 1, focusTarget = null;
  let paused = false, userPaused = false, hoverHold = false, holdLin = 1, hovered = -1, clock = 0, entranceStart = null;
  const BASE = 7; // degrees per second
  const ENTER_MS = 700, ENTER_STAGGER = 34;     // pages fly in from depth over ~1.2 s
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const hv = new Float32Array(N), nb = new Float32Array(N);   // eased hover lift / neighbour push
  const lastB = new Float32Array(N).fill(-1);                  // last brightness written (skip tiny repaints)
  const lastVis = new Array(N).fill(null);
  const lastZ = new Int32Array(N).fill(-1);

  function frame(dt) {
    clock += dt;
    // the ring glides to a stop (about 0.6 s) and picks up again more gently (about 1.4 s);
    // smoothstep keeps both ends of the change soft, so there is never a jolt
    const stopped = paused || userPaused || hoverHold;
    holdLin = stopped ? Math.max(0, holdLin - dt / 0.6) : Math.min(1, holdLin + dt / 1.4);
    hold = holdLin * holdLin * (3 - 2 * holdLin);
    // inertia: the speed eases toward its target instead of jumping
    kick *= Math.exp(-dt * 1.6);
    const targetVel = dir * BASE + kick;
    vel += (targetVel - vel) * Math.min(1, dt * 3);
    if (focusTarget !== null) {
      const diff = ((focusTarget - angle + 540) % 360) - 180;
      angle += diff * Math.min(1, dt * 6);
      if (Math.abs(diff) < 0.2) focusTarget = null;
    } else {
      angle += vel * dt * hold;
    }
    const now = performance.now();
    if (entranceStart === null) entranceStart = now;
    const entering = now - entranceStart < ENTER_MS + N * ENTER_STAGGER + 50;
    const idle = 1 - Math.min(1, Math.abs(kick) / 60);          // float only while calm
    const k = Math.min(1, dt * 6);
    for (let j = 0; j < N; j++) {
      // hover: lift the hovered page, push its neighbours aside and dim them
      const left = (hovered + N - 1) % N, right = (hovered + 1) % N;
      hv[j] += ((j === hovered ? 1 : 0) - hv[j]) * k;
      nb[j] += ((hovered < 0 ? 0 : j === left ? -1 : j === right ? 1 : 0) - nb[j]) * k;
      const th = ((j * STEP + angle + nb[j] * 1.6) % 360 + 360) % 360;
      const rad = th * Math.PI / 180;
      let x = R * Math.sin(rad), z = -CENTER - R * Math.cos(rad);
      const el = els[j];
      const visible = z < PERSP * 0.35;
      if (lastVis[j] !== visible) { el.style.visibility = visible ? "visible" : "hidden"; lastVis[j] = visible; }
      if (!visible) continue;
      // entrance: fly in from depth, staggered
      let e = 1;
      if (entering) {
        e = easeOut(Math.max(0, Math.min(1, (now - entranceStart - j * ENTER_STAGGER) / ENTER_MS)));
        el.style.opacity = e.toFixed(3);
      } else if (el.style.opacity) el.style.opacity = "";
      z -= (1 - e) * 1400 * (W / 240);
      z += hv[j] * 40;
      const y = Math.sin(clock * 0.9 + j * 0.7) * 4 * idle;
      // depth cue: the pages you look at straight on stay crisp; pages swinging off to the sides
      // dim and soften a little (only rewritten when it visibly changes)
      const dist = Math.hypot(x, PERSP - z);
      const edge = Math.min(1, Math.abs(x) / R);
      const b = (1 - edge * edge * 0.4) * (1 - Math.abs(nb[j]) * 0.22);
      if (Math.abs(b - lastB[j]) > 0.012) {          // small steps, so the dimming never visibly jumps
        lastB[j] = b;
        el.style.filter = `brightness(${b.toFixed(3)})`;
      }
      const zi = Math.round(1000 - dist / 10);
      if (zi !== lastZ[j]) { lastZ[j] = zi; el.style.zIndex = String(zi); }
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${-th}deg)`;
    }
  }

  // Scroll / swipe speeds the ring up; scrolling up reverses it. The speed follows with inertia.
  // Only while the ring is on screen, so reading the cases above it doesn't spin it.
  let ringInView = false;
  if ("IntersectionObserver" in window) new IntersectionObserver(([en]) => { ringInView = en.isIntersecting; }, { threshold: 0.35 }).observe(stage);
  else ringInView = true;
  function nudge(dy) {
    if (!dy || paused || userPaused || !ringInView) return;
    lastSpin = performance.now();
    dropHover();                       // scrolling always wins over a hover: keep spinning, open nothing
    // reverse only on a clear scroll the other way: trackpads end a swipe with tiny backward ticks,
    // which used to flip the ring for a moment (the twitch)
    const now = performance.now();
    if (Math.sign(dy) !== dir) {
      if (now - revAt > 250) revSum = 0;
      revAt = now; revSum += Math.abs(dy);
      if (revSum < 60) return;
      dir = -dir; revSum = 0; kick = 0;
    } else revSum = 0;
    kick = Math.max(-300, Math.min(300, kick + dy * 0.3));
  }
  vel = BASE;
  let lastY = null, revSum = 0, revAt = 0;
  window.addEventListener("wheel", (e) => nudge(e.deltaY), { passive: true });
  window.addEventListener("touchmove", (e) => {
    const y = e.touches[0].clientY;
    if (lastY !== null) nudge((lastY - y) * 2);
    lastY = y;
  }, { passive: true });
  window.addEventListener("touchend", () => (lastY = null));

  // Hover: the ring glides to a stop first, then the page grows out of it. Passing over a page
  // quickly only slows the ring a touch and lets it carry on. Click, tap and Enter open at once.
  // A hover only counts when the mouse itself moves onto a page. Pages sliding under a still
  // cursor while you scroll to spin the ring are ignored, so scrolling never stops it or opens a page.
  const OPEN_AFTER = 620;
  let hoverTimer = null, lastMove = 0, lastSpin = 0;
  let mx = -1, my = -1;   // the browser also fires mousemove when things slide under a still cursor: count only real moves
  window.addEventListener("mousemove", (e) => {
    if (Math.abs(e.clientX - mx) + Math.abs(e.clientY - my) < 2) return;
    mx = e.clientX; my = e.clientY; lastMove = performance.now();
  }, { passive: true });
  function dropHover() {
    clearTimeout(hoverTimer); hoverTimer = null;
    if (hovered >= 0) els[hovered].classList.remove("hot");
    hovered = -1;
    if (viewer.hidden) hoverHold = false;
  }
  els.forEach((el) => {
    const i = Number(el.dataset.i), j = els.indexOf(el);
    const tryHover = () => {
      if (!hoverable.matches || viewer.hidden === false || hovered === j) return;
      const now = performance.now();
      if (now - lastMove > 120 || now - lastSpin < 450) return;   // not a real mouse move, or mid-scroll
      if (hovered >= 0) els[hovered].classList.remove("hot");
      hovered = j; el.classList.add("hot");
      hoverHold = true;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => { hoverTimer = null; if (hovered === j) open(i, el); }, OPEN_AFTER);
    };
    el.addEventListener("mouseenter", tryHover);
    el.addEventListener("mousemove", tryHover);
    el.addEventListener("mouseleave", () => { if (hovered === j) dropHover(); });
    el.addEventListener("click", () => { clearTimeout(hoverTimer); hoverTimer = null; if (viewer.hidden) open(i, el); });
    el.addEventListener("focus", () => { focusTarget = -els.indexOf(el) * STEP; });
  });

  // Arrow keys on the ring move focus to the next / previous page.
  ring.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const cur = Number(document.activeElement?.dataset?.i ?? 0);
    const next = (cur + (e.key === "ArrowRight" ? 1 : -1) + items.length) % items.length;
    els[next].focus();
  });

  // ---------- enlarged view ----------
  let current = null, opener = null, entered = false, byKeyboard = false;
  // A click with detail 0 comes from Enter / Space, so focus goes back to the page on close.
  document.addEventListener("click", (e) => { byKeyboard = e.detail === 0; }, true);

  function targetRect() {
    let h = window.innerHeight * 0.85, w = h * RATIO;
    if (w > window.innerWidth * 0.94) { w = window.innerWidth * 0.94; h = w / RATIO; }
    return { w, h };
  }

  function setImage(i) {
    const it = items[i];
    vImg.src = src(it.thumb);           // instant
    vImg.alt = it.alt;
    const full = new Image();            // large one only once a page is opened
    full.onload = () => { if (current === i) vImg.src = full.src; };
    full.src = src(it.full);
  }

  function open(i, fromEl) {
    if (closing) { closing.cancel(); closing = null; viewer.classList.remove("closing"); backdrop.getAnimations().forEach((a) => a.cancel()); }
    els.forEach((e) => e.classList.remove("hot")); hovered = -1;
    current = i; opener = fromEl; entered = false;
    paused = true; hoverHold = false;
    const { w, h } = targetRect();
    vPage.style.width = `${w}px`; vPage.style.height = `${h}px`;
    setImage(i);
    viewer.hidden = false;
    document.body.classList.add("viewing");

    // Lift the page out of the ring: animate from its spot to the centre.
    const animate = !reduced.matches && fromEl && vPage.animate;
    if (animate) {
      const a = fromEl.getBoundingClientRect(), b = vPage.getBoundingClientRect();
      const s = a.height / b.height;
      vPage.animate([
        { transform: `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px, ${a.top + a.height / 2 - (b.top + b.height / 2)}px) scale(${s})` },
        { transform: "none" }
      ], { duration: 760, easing: "cubic-bezier(.25,.1,.25,1)" });
      backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 640, easing: "ease-out" });
    }
    vClose.focus({ preventScroll: true });
  }

  // ---------- zoom: a second click / tap on the enlarged page fills the screen width ----------
  let zoomed = false, drag = null, dragged = false;
  function setZoom(on, at) {
    if (on === zoomed) return;
    // keep the clicked point under the pointer (or the top-centre when using the keyboard)
    const r = vPage.getBoundingClientRect();
    const fx = at ? (at.clientX - r.left) / r.width : 0.5;
    const fy = at ? (at.clientY - r.top) / r.height : 0;
    const before = vImg.getBoundingClientRect();
    zoomed = on;
    viewer.classList.toggle("zoomed", on);
    vZoom.setAttribute("aria-pressed", String(on));
    vZoom.setAttribute("aria-label", on ? "Zoom out" : "Zoom in");
    vZoom.firstElementChild.textContent = on ? "−" : "+";
    if (on) {
      vPage.style.width = ""; vPage.style.height = "";
      const nr = vPage.getBoundingClientRect();
      viewer.scrollTop = fy * nr.height - (at ? at.clientY : 0);
      viewer.scrollLeft = 0;
    } else {
      const { w, h } = targetRect();
      vPage.style.width = `${w}px`; vPage.style.height = `${h}px`;
      viewer.scrollTop = 0;
    }
    entered = false;
    // smooth scale from the old size to the new one (FLIP)
    if (!reduced.matches && at !== undefined) {
      const after = vImg.getBoundingClientRect();
      const s = before.width / after.width;
      vImg.animate([
        { transformOrigin: "0 0", transform: `translate(${before.left - after.left}px, ${before.top - after.top}px) scale(${s})` },
        { transformOrigin: "0 0", transform: "none" }
      ], { duration: 300, easing: "cubic-bezier(.22,1,.36,1)" });
    }
  }
  vImg.addEventListener("click", (e) => {
    if (dragged) { dragged = false; return; }
    setZoom(!zoomed, e);
  });
  vZoom.addEventListener("click", () => setZoom(!zoomed, null));
  // drag to pan with a mouse (touch screens scroll and pinch natively)
  vPage.addEventListener("pointerdown", (e) => {
    if (!zoomed || e.pointerType !== "mouse" || e.button !== 0 || e.target !== vImg) return;
    drag = { x: e.clientX, y: e.clientY, l: viewer.scrollLeft, t: viewer.scrollTop };
    dragged = false;
  });
  window.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) { dragged = true; viewer.classList.add("dragging"); }
    viewer.scrollLeft = drag.l - dx; viewer.scrollTop = drag.t - dy;
  });
  window.addEventListener("pointerup", () => { drag = null; viewer.classList.remove("dragging"); });
  vImg.addEventListener("dragstart", (e) => e.preventDefault());

  let closing = null;
  function close() {
    if (viewer.hidden || closing) return;
    setZoom(false);
    const finish = () => {
      closing = null;
      viewer.hidden = true;
      viewer.classList.remove("closing");
      document.body.classList.remove("viewing");
      paused = false;
      if (opener && byKeyboard) opener.focus({ preventScroll: true });
      current = null;
    };
    // shrink back into its spot in the ring (reverse of opening); input is never blocked meanwhile
    const from = opener && opener.isConnected ? opener.getBoundingClientRect() : null;
    if (reduced.matches || !from || !from.width) { finish(); return; }
    viewer.classList.add("closing");
    const b = vPage.getBoundingClientRect();
    const s = from.height / b.height;
    closing = vPage.animate([
      { transform: "none" },
      { transform: `translate(${from.left + from.width / 2 - (b.left + b.width / 2)}px, ${from.top + from.height / 2 - (b.top + b.height / 2)}px) scale(${s})` }
    ], { duration: 680, easing: "cubic-bezier(.42,0,.25,1)" });
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 640, easing: "ease-in-out", fill: "forwards" }).finished.catch(() => {});
    closing.finished.then(finish, finish);
  }

  function step(d) {
    if (current === null) return;
    viewer.scrollTop = 0;
    current = (current + d + items.length) % items.length;
    setImage(current);
  }

  vClose.addEventListener("click", close);
  backdrop.addEventListener("click", close);
  vPage.addEventListener("mouseenter", () => (entered = true));
  // Move the mouse away from the page to close it (once the mouse has been on it).
  vPage.addEventListener("mouseleave", () => { if (entered && hoverable.matches && !zoomed) close(); });
  document.addEventListener("keydown", (e) => {
    if (viewer.hidden) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "+" || e.key === "=") setZoom(true, null);
    else if (e.key === "-") setZoom(false, null);
    else if (e.key === "Tab") { // keep focus in the dialog: zoom <-> close
      e.preventDefault();
      (document.activeElement === vClose ? vZoom : vClose).focus();
    }
  });
  window.addEventListener("resize", () => {
    measure();
    if (!viewer.hidden && !zoomed) { const { w, h } = targetRect(); vPage.style.width = `${w}px`; vPage.style.height = `${h}px`; }
  });

  // ---------- run ----------
  let raf = null, last = 0;
  const loop = (t) => { frame(Math.min(0.05, (t - last) / 1000 || 0)); last = t; raf = requestAnimationFrame(loop); };

  // Pause control for the turning ring
  const pauseBtn = document.getElementById("ring-pause");
  if (pauseBtn) pauseBtn.addEventListener("click", () => {
    userPaused = !userPaused; kick = 0;
    pauseBtn.setAttribute("aria-pressed", String(userPaused));
    pauseBtn.textContent = userPaused ? "Play" : "Pause";
  });

  function setMode() {
    const useGrid = reduced.matches || small.matches;
    wall.hidden = useGrid;
    grid.hidden = !useGrid;
    if (pauseBtn) pauseBtn.hidden = useGrid;
    if (useGrid) { cancelAnimationFrame(raf); raf = null; }
    else if (!raf) { measure(); last = performance.now(); raf = requestAnimationFrame(loop); }
  }
  reduced.addEventListener?.("change", setMode);
  small.addEventListener?.("change", setMode);
  setMode();
  if (window.Motion) {
    window.Motion.ambient(stage);                                // pause the light sweep off-screen
    gridEls.forEach((el) => window.Motion.reveal(el, "up"));      // list view: rows fade up in a stagger
  }
})();
