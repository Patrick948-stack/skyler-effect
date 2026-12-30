// Home: the intro (once per visit, ~2 s), a very light depth effect and the scroll cue.
// Intro: the image fades up from black, a wipe opens from the centre seam, the headline rises word
// by word, the subline fades in, the buttons pop in and the corner card slides in.
// Any scroll, tap or key finishes the intro at once. Nothing here runs with reduced motion.
(function () {
  const M = window.Motion || { reduced: false, fine: false };
  const html = document.documentElement;
  const fig = document.querySelector(".hero-figure");
  const depth = document.querySelector(".hero-depth");
  const img = document.querySelector(".hero-img");
  const h1 = document.querySelector(".hero h1");
  const sub = document.querySelector(".hero-sub");
  const tag = document.querySelector(".hero-tagline");
  const pills = [...document.querySelectorAll(".hero-buttons .pill")];
  const card = document.querySelector(".corner-card");
  const cue = document.querySelector(".scroll-cue");
  if (!fig || !depth) return;

  const EASE_OUT = "cubic-bezier(.22,1,.36,1)", EASE_IO = "cubic-bezier(.65,0,.35,1)";

  // ---------- intro ----------
  if (html.classList.contains("mt-intro")) {
    try { sessionStorage.setItem("mt-intro", "1"); } catch (e) {}
    // headline words, each in its own mask (the text stays one readable heading)
    const wrap = (t) => t.trim().split(/\s+/).map((w) => `<span class="hw"><span>${w}</span></span>`).join(" ");
    const lines = [...h1.querySelectorAll(".hl")];
    h1.innerHTML = lines.length ? lines.map((l) => `<span class="hl">${wrap(l.textContent)}</span>`).join(" ") : wrap(h1.textContent);
    const words = [...h1.querySelectorAll(".hw > span")];
    const seam = fig; // ::after pseudo animated via the figure's pseudoElement option
    const anims = [];
    const play = (el, kf, opt, pseudo) => {
      if (!el) return;
      const a = el.animate(kf, Object.assign({ fill: "backwards" }, opt, pseudo ? { pseudoElement: pseudo } : {}));
      anims.push(a);
    };
    play(img, [{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: "linear" });
    play(seam, [{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 1, offset: .6 }, { opacity: 0 }], { duration: 1100, delay: 100, easing: "linear" }, "::after");
    play(depth, [{ clipPath: "inset(0 50% 0 50%)" }, { clipPath: "inset(0 0% 0 0%)" }], { duration: 900, delay: 200, easing: EASE_IO });
    play(h1, [{ opacity: 1 }, { opacity: 1 }], { duration: 1, delay: 0 });
    words.forEach((w, i) => play(w, [{ transform: "translateY(105%)" }, { transform: "translateY(0)" }], { duration: 600, delay: 800 + Math.min(i, 7) * 60, easing: EASE_OUT }));
    if (tag) play(tag, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 600, delay: 950, easing: EASE_OUT });
    play(sub, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 600, delay: 1150, easing: EASE_OUT });
    pills.forEach((p, i) => play(p, [{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "scale(1)" }], { duration: 300, delay: 1350 + i * 60, easing: EASE_OUT }));
    play(card, [{ opacity: 0, transform: "translateX(28px)" }, { opacity: 1, transform: "none" }], { duration: 600, delay: 1400, easing: EASE_OUT });
    play(cue, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 1750, easing: "linear" });
    html.classList.remove("mt-intro");   // WAAPI now holds the start states during each delay

    // skippable: any scroll, tap or key jumps to the end (the tap itself still goes through)
    const skip = () => { anims.forEach((a) => { try { a.finish(); } catch (e) {} }); off(); };
    const evs = ["wheel", "touchstart", "pointerdown", "keydown"];
    const off = () => evs.forEach((t) => window.removeEventListener(t, skip, true));
    evs.forEach((t) => window.addEventListener(t, skip, { capture: true, passive: true }));
    setTimeout(off, 2200);
  }

  // ---------- depth: slower-than-scroll (6% max) and a few px with the mouse (desktop) ----------
  if (M.reduced) return;
  const fine = M.fine;
  const SLACK = fine ? 1.012 : 1;           // just enough overscan for an 8 px mouse shift
  let tx = 0, ty = 0, mx = 0, my = 0, raf = null, inView = true;
  depth.style.willChange = "transform";
  const target = () => {
    const py = Math.min(14, Math.max(0, window.scrollY * 0.06));
    return { x: tx, y: ty + py };
  };
  function step() {
    raf = null;
    const t = target();
    mx += (t.x - mx) * 0.08; my += (t.y - my) * 0.08;
    depth.style.transform = `translate3d(${mx.toFixed(2)}px, ${my.toFixed(2)}px, 0) scale(${SLACK})`;
    if (Math.abs(t.x - mx) > 0.05 || Math.abs(t.y - my) > 0.05) kick();
  }
  const kick = () => { if (!raf && inView) raf = requestAnimationFrame(step); };
  window.addEventListener("scroll", kick, { passive: true });
  if (fine) {
    window.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      tx = (e.clientX / window.innerWidth - 0.5) * 2 * 8;   // ±8 px
      ty = (e.clientY / window.innerHeight - 0.5) * 2 * 4;  // ±4 px
      kick();
    }, { passive: true });
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([en]) => { inView = en.isIntersecting; if (inView) kick(); }).observe(fig);
  }
  kick();

  // ---------- scroll cue: only when there is something below; fades once you scroll ----------
  if (cue) {
    M.ambient && M.ambient(cue);
    const upd = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight > 40;
      cue.classList.toggle("gone", !scrollable || window.scrollY > 40);
    };
    window.addEventListener("scroll", upd, { passive: true });
    window.addEventListener("resize", upd);
    upd();
  }
})();
