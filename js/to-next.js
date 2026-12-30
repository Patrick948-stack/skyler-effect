// Issue page: the wall is the last screen, so scrolling there spins it instead of moving on.
// A "Next: The Solution" button floats in once the wall is on screen; after a while of spinning it
// glows to remind the reader it is there. Clicking it raises a dark curtain, then the Solution
// page opens and the curtain sinks away there. With reduced motion it is a plain link.
(() => {
  const btn = document.getElementById("wall-next");
  const mag = document.getElementById("magazine");
  if (!btn || !mag) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let hint = null;

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => {
      btn.classList.toggle("show", e.isIntersecting);
      clearTimeout(hint);
      if (e.isIntersecting && !reduced) hint = setTimeout(() => btn.classList.add("glow"), 9000);
    }, { threshold: 0, rootMargin: "0px 0px -40% 0px" }).observe(mag);
  } else btn.classList.add("show");

  btn.addEventListener("click", (e) => {
    if (reduced || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    try { sessionStorage.setItem("tn-arrive", "1"); } catch (err) {}
    document.documentElement.classList.add("tn-go");
    setTimeout(() => { location.href = btn.href; }, 820);
  });
  // coming back with the Back button: lift the curtain
  addEventListener("pageshow", (e) => { if (e.persisted) document.documentElement.classList.remove("tn-go"); });
})();
