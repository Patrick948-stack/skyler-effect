// Motion: shared by every page. Loaded in <head> (plain script, no modules, works on double-click).
// - one IntersectionObserver for every scroll reveal (each element reveals once, then is unhooked)
// - sticky header that hides on the way down, scroll-progress hairline, sliding menu underline
// - page cross-fade (View Transitions where the browser supports them, a plain fade otherwise)
// - magnetic pills and tile spotlight on desktop pointers only
// - ambient loops pause off-screen and when the tab is hidden
// Speeds live in css/motion.css (--dur-*, --ease-*, --stagger).
(function () {
  "use strict";
  const html = document.documentElement;
  html.classList.add("mt");

  const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mqFine = window.matchMedia("(hover: hover) and (pointer: fine)");
  const STAGGER = 60, MAX_STAGGER = 7;
  const store = {
    get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { sessionStorage.removeItem(k); } catch (e) {} },
  };

  const Motion = (window.Motion = {
    get reduced() { return mqReduce.matches; },
    get fine() { return mqFine.matches && !mqReduce.matches; },
    STAGGER,
  });

  // ---------- page transitions ----------
  // Cross-document View Transitions only run over http(s) in supporting browsers.
  // Everywhere else (including double-clicked files) a 150 ms fade out / 300 ms fade in.
  const nativeVT = "onpagereveal" in window && location.protocol !== "file:";
  let arrivedByVT = false;
  window.addEventListener("pagereveal", (e) => { if (e.viewTransition) arrivedByVT = true; });
  if (!nativeVT && store.get("mt-nav") && !mqReduce.matches) {
    html.classList.add("mt-arriving");
    setTimeout(() => html.classList.remove("mt-arriving"), 450);
  }
  store.del("mt-nav");

  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target && a.target !== "_self") return;
    if (a.hasAttribute("download")) return;
    const url = new URL(a.href, location.href);
    if (url.protocol !== location.protocol || url.host !== location.host) return;
    if (url.pathname === location.pathname && url.hash) return;          // in-page jump
    // remember which menu item we leave from, so the underline can slide on the next page
    const cur = document.querySelector('.nav-links a[aria-current="page"]');
    if (cur) store.set("mt-ink-from", String([...document.querySelectorAll(".nav-links a")].indexOf(cur)));
    store.set("mt-nav", "1");
    if (nativeVT || mqReduce.matches) return;                            // the browser handles it
    e.preventDefault();
    html.classList.add("mt-leaving");
    setTimeout(() => { location.href = url.href; }, 150);
  });
  window.addEventListener("pageshow", (e) => { if (e.persisted) html.classList.remove("mt-leaving", "mt-arriving"); });

  // ---------- reveals: one observer for the whole site ----------
  const hooks = new WeakMap();
  let batch = 0, batchTimer = null;
  const io = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      io.unobserve(el);
      reveal(el);
    });
  }, { threshold: 0, rootMargin: "0px 0px -8% 0px" }) : null;

  function reveal(el) {
    // siblings arriving together are staggered 60 ms apart, 8 at most, then together
    const i = Math.min(batch++, MAX_STAGGER);
    clearTimeout(batchTimer); batchTimer = setTimeout(() => { batch = 0; }, 80);
    const delay = mqReduce.matches ? 0 : i * STAGGER;
    if (el.dataset.reveal) el.style.setProperty("--rd", `${delay}ms`);
    if (el.dataset.reveal === "lines") markLines(el);
    el.classList.add("is-in");
    (hooks.get(el) || []).forEach((fn) => fn(el, delay));
    hooks.delete(el);
    if (el.dataset.reveal) {
      const dur = el.dataset.reveal === "left" || el.dataset.reveal === "right" ? 900 : 600;
      const lines = el.dataset.reveal === "lines" ? 400 : 0;
      setTimeout(() => { el.removeAttribute("data-reveal"); el.style.removeProperty("--rd"); }, dur + delay + lines + 60);
    }
  }

  // Run fn once when el first scrolls into view (shares the one observer).
  Motion.when = (el, fn) => {
    if (!el) return;
    if (el.classList.contains("is-in")) { fn(el, 0); return; }
    const list = hooks.get(el) || [];
    list.push(fn); hooks.set(el, list);
    if (io) io.observe(el); else reveal(el);
  };

  // Mark an element to fade and rise (or slide / mask lines) into view.
  Motion.reveal = (el, kind = "up") => {
    if (!el || el.dataset.revealBound) return;
    el.dataset.revealBound = "1";
    if (mqReduce.matches || !io) { el.classList.add("is-in"); return; }
    if (kind === "lines") splitWords(el);
    el.dataset.reveal = kind;
    io.observe(el);
  };

  // Headlines: each word sits in a mask; words on the same line rise together, line after line.
  function splitWords(el) {
    if (el.querySelector(".mt-w")) return;
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach((p) => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
            const w = document.createElement("span"); w.className = "mt-w";
            const inner = document.createElement("span"); inner.textContent = p;
            w.appendChild(inner); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && !n.classList.contains("mt-w")) walk(n);
      });
    };
    walk(el);
  }
  function markLines(el) {
    let line = -1, top = null;
    el.querySelectorAll(".mt-w").forEach((w) => {
      const t = w.offsetTop;
      if (top === null || Math.abs(t - top) > 4) { line++; top = t; }
      w.style.setProperty("--line", line);
    });
  }

  // Everything that reveals on scroll, by selector. Pages that render later call Motion.scan(root).
  const RULES = [
    [".content .page-title, .content .section-title, .content .sub-title", "lines"],
    [".content .eyebrow-dark, .content .lede, .try-card, .limits-card, .tile, .action, .link-list li, .lap-scene, .slate-scene, .loop", "up"],
    [".half:not(.industry)", "left"],
    [".half.industry", "right"],
  ];
  Motion.scan = (root = document) => {
    RULES.forEach(([sel, kind]) => root.querySelectorAll(sel).forEach((el) => Motion.reveal(el, kind)));
    // seams between major sections
    root.querySelectorAll(".half + .half, .link-list + .section-title").forEach((el) => {
      el.classList.add("mt-seam-host");
      el.style.setProperty("--seam-gap", el.matches(".half") ? "72px" : "56px");
      Motion.when(el, () => el.classList.add("mt-seam-on"));
    });
    // arrows that nudge on hover
    root.querySelectorAll(".corner-arrow").forEach((a) => a.classList.add("mt-arrow"));
    root.querySelectorAll(".item-link a span[aria-hidden]").forEach((a) => a.classList.add("mt-arrow", "diag"));
    root.querySelectorAll(".scr-pill span[aria-hidden]").forEach((a) => a.classList.add("mt-arrow", a.textContent.includes("↑") ? "up" : "x"));
  };

  // ---------- ambient loops: pause when off-screen or the tab is hidden ----------
  const ambientIO = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => en.target.classList.toggle("mt-paused", !en.isIntersecting));
  }) : null;
  Motion.ambient = (el) => { if (el && ambientIO) ambientIO.observe(el); };
  document.addEventListener("visibilitychange", () => html.classList.toggle("mt-paused", document.hidden));

  // ---------- after the page is parsed ----------
  function ready() {
    // scroll progress hairline
    const bar = document.createElement("div");
    bar.className = "mt-progress"; bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);

    const header = document.querySelector(".site-header");
    const nav = document.querySelector(".nav");
    let lastY = window.scrollY, ticking = false;
    function onScroll() {
      ticking = false;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const y = Math.max(0, Math.min(max, window.scrollY));   // ignore the rubber-band bounce at either end
      bar.style.transform = `scaleX(${max > 4 ? Math.min(1, y / max) : 0})`;
      if (header) {
        header.classList.toggle("mt-scrolled", y > 8);
        const menuOpen = nav && nav.classList.contains("open");
        if (y > lastY + 4 && y > 140 && !menuOpen) header.classList.add("mt-hidden");
        else if (y < lastY - 4 || y < 140) header.classList.remove("mt-hidden");
      }
      lastY = y;
    }
    window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();

    // menu underline: one bar that slides from the item you came from to this page's item
    const ul = document.querySelector(".nav-links");
    const cur = ul && ul.querySelector('a[aria-current="page"]');
    if (cur) {
      const ink = document.createElement("span");
      ink.className = "nav-ink"; ink.setAttribute("aria-hidden", "true");
      ul.appendChild(ink);
      const links = [...ul.querySelectorAll("a")];
      const at = (a) => {
        const ur = ul.getBoundingClientRect(), r = a.getBoundingClientRect();
        return `translateX(${(r.left - ur.left + 14).toFixed(1)}px) scaleX(${Math.max(1, r.width - 28).toFixed(1)})`;
      };
      const place = () => { ink.style.transform = at(cur); };
      place();
      const from = Number(store.get("mt-ink-from"));
      store.del("mt-ink-from");
      if (!arrivedByVT && !mqReduce.matches && links[from] && links[from] !== cur && ul.offsetParent) {
        ink.animate([{ transform: at(links[from]) }, { transform: at(cur) }], { duration: 300, easing: "cubic-bezier(.22,1,.36,1)" });
      }
      window.addEventListener("resize", place);
      if (document.fonts) document.fonts.ready.then(place);
    }

    // magnetic pills (desktop pointers only, 6 px at most)
    document.addEventListener("pointermove", (e) => {
      if (!Motion.fine || e.pointerType !== "mouse") return;
      const p = e.target.closest && e.target.closest(".pill");
      if (!p) return;
      const r = p.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      p.style.setProperty("--mag-x", `${(Math.max(-1, Math.min(1, dx)) * 6).toFixed(1)}px`);
      p.style.setProperty("--mag-y", `${(Math.max(-1, Math.min(1, dy)) * 4).toFixed(1)}px`);
    }, { passive: true });
    document.addEventListener("pointerout", (e) => {
      const p = e.target.closest && e.target.closest(".pill");
      if (p && !p.contains(e.relatedTarget)) { p.style.removeProperty("--mag-x"); p.style.removeProperty("--mag-y"); }
    });

    // spotlight that follows the cursor inside tiles (desktop only)
    document.addEventListener("pointermove", (e) => {
      if (!Motion.fine) return;
      const t = e.target.closest && e.target.closest(".tile");
      if (!t) return;
      const r = t.getBoundingClientRect();
      t.style.setProperty("--mx", `${(e.clientX - r.left).toFixed(0)}px`);
      t.style.setProperty("--my", `${(e.clientY - r.top).toFixed(0)}px`);
    }, { passive: true });

    Motion.scan(document);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready);
  else ready();
})();
