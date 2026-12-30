// The test. Runs entirely in the browser; nothing is sent anywhere.
// Two routes with the same logic: the quick test (about 5 minutes, half of every part) and the full test (about 10).
// Order: intro (timer on by default) → A (verdicts) → B (word pairing) → C (first impressions) → E (what I say) → results → reveal.
// Each story has a female and a male version with different details but the same offense and kind of reason;
// a person sees only one version of each story.
// Content lives in data/test.json. Maths lives in js/stats.js.

(async () => {
  const app = document.getElementById("test-app");
  const screen = document.getElementById("screen");
  const bar = document.getElementById("progress-fill");
  const progressWrap = document.getElementById("progress");

  const T = window.SITE && window.SITE.test;
  if (!T) {
    screen.innerHTML = `<div class="panel"><h1>The test couldn't load.</h1><p>data/site-data.js is missing. Run <code>python3 tools/build-data.py</code>.</p></div>`;
    return;
  }
  let { verdictSeconds: VERDICT_SECONDS, impressionSeconds: IMPRESSION_SECONDS } = T;   // null = no timer
  const {
    blamePrompt: BLAME_PROMPT, blameScale: BLAME_SCALE,
    scenarios: SCENARIOS, pairing: PAIRING, impressions: IMPRESSIONS,
    statementScale: STATEMENT_SCALE, statements: STATEMENTS, equalBlameStatement: EQUAL_BLAME_STATEMENT
  } = T;

  // ---------- small helpers ----------
  const shuffle = (xs) => {
    const a = xs.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (x, d = 2) => Number(x.toFixed(d)).toString();
  const fmt1 = (x) => (Math.round(x * 10) / 10).toFixed(1);

  function fill(text, item, gender) {
    const name = item[gender];
    return text
      .replaceAll("{name's}", `${name}'s`)
      .replaceAll("{name}", name)
      .replaceAll("{refl}", gender === "female" ? "herself" : "himself")
      .replaceAll("{their}", gender === "female" ? "her" : "his");
  }
  // The female or male version of a story, with or without its added line of context.
  const storyOf = (s, g, withPressure) => fill(s.versions[g].story, s, g) + (withPressure ? " " + fill(s.versions[g].pressure, s, g) : "");

  // Sizes of the two routes. The short test is half of every part.
  const SIZES = {
    full: { name: "full test", minutes: 10, perType: 4, warmup: PAIRING.warmupTrials, block: PAIRING.blockTrials, impressions: 6, statements: 6 },
    short: { name: "quick test", minutes: 5, perType: 2, warmup: Math.round(PAIRING.warmupTrials / 2), block: Math.round(PAIRING.blockTrials / 2), impressions: 4, statements: 3 }
  };
  let SIZE = SIZES.full;

  // Progress: each answered item moves the bar.
  const TOTAL_UNITS = () => SIZE.perType * 4 + 3 + SIZE.impressions + SIZE.statements * 2 + 1 + 1;
  let done = 0;
  const tick = (n = 1) => {
    done += n;
    bar.style.transform = `translateX(${(Math.min(100, (done / TOTAL_UNITS()) * 100) - 100).toFixed(2)}%)`;
  };

  // ---------- motion (speeds from css/motion.css; nothing here delays input) ----------
  const RM = () => (window.Motion ? window.Motion.reduced : window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const EASE_OUT = "cubic-bezier(.22,1,.36,1)", EASE_IO = "cubic-bezier(.65,0,.35,1)";

  // New screens slide in from the direction of travel while the old one slides out the other way.
  // { curtain: true } lifts the new screen like a curtain instead (used for the reveal).
  function show(html, { focus = true, curtain = false, dir = 1 } = {}) {
    const animate = !RM() && screen.firstElementChild && typeof screen.animate === "function";
    if (animate && !curtain) {
      const r = screen.getBoundingClientRect(), pr = app.getBoundingClientRect();
      const ghost = screen.cloneNode(true);
      ghost.removeAttribute("id"); ghost.removeAttribute("aria-live");
      ghost.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
      ghost.setAttribute("aria-hidden", "true"); ghost.inert = true; ghost.className = "screen screen-ghost";
      Object.assign(ghost.style, { position: "absolute", left: `${r.left - pr.left}px`, top: `${r.top - pr.top}px`, width: `${r.width}px`, height: `${r.height}px`, pointerEvents: "none" });
      app.appendChild(ghost);
      ghost.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${-24 * dir}px)` }],
        { duration: 200, easing: EASE_IO, fill: "forwards" }).finished.then(() => ghost.remove(), () => ghost.remove());
    }
    screen.innerHTML = html;
    if (animate) {
      if (curtain) {
        screen.animate([{ clipPath: "inset(100% 0 0 0)", transform: "translateY(24px)" }, { clipPath: "inset(0 0 0 0)", transform: "none" }],
          { duration: 900, easing: EASE_IO });
      } else {
        screen.animate([{ opacity: 0, transform: `translateX(${24 * dir}px)` }, { opacity: 1, transform: "none" }],
          { duration: 300, easing: EASE_OUT });
      }
    }
    if (focus) {
      const h = screen.querySelector("h1, h2");
      if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
    }
    window.scrollTo({ top: 0 });
  }

  // A screen with a heading, some paragraphs and one button. Resolves on click.
  function infoScreen({ eyebrow, title, body, button = "Continue" }) {
    show(`
      <div class="panel info">
        ${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ""}
        <h1>${title}</h1>
        ${body}
        <button class="pill pill-filled" id="go">${button}</button>
      </div>`);
    return new Promise((resolve) => {
      document.getElementById("go").addEventListener("click", resolve, { once: true });
    });
  }

  // A row of numbered buttons (1–7 or 1–6). Resolves with the number, or null on timeout.
  function scaleButtons(min, max, minLabel, maxLabel) {
    let btns = "";
    for (let v = min; v <= max; v++) btns += `<button class="scale-btn" data-v="${v}">${v}</button>`;
    return `
      <div class="scale" role="group" aria-label="${min} = ${minLabel}, ${max} = ${maxLabel}">
        <div class="scale-row">${btns}</div>
        <div class="scale-ends"><span>${min} · ${minLabel}</span><span>${max} · ${maxLabel}</span></div>
      </div>`;
  }

  function awaitScale({ seconds = null } = {}) {
    return new Promise((resolve) => {
      const start = performance.now();
      let finished = false;
      let timer = null, countdown = null, stopRing = () => {};

      const finish = (value) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer); clearInterval(countdown); stopRing();
        document.removeEventListener("keydown", onKey);
        resolve({ value, rt: Math.round(performance.now() - start) });
      };
      const onKey = (e) => {
        const btn = screen.querySelector(`.scale-btn[data-v="${e.key}"]`);
        if (btn) finish(Number(e.key));
      };

      screen.querySelectorAll(".scale-btn").forEach((b) =>
        b.addEventListener("click", () => finish(Number(b.dataset.v))));
      document.addEventListener("keydown", onKey);

      if (seconds) {
        const left = screen.querySelector(".time-left");
        stopRing = startRing(seconds);
        countdown = setInterval(() => {
          const s = Math.max(0, Math.ceil(seconds - (performance.now() - start) / 1000));
          if (left) left.textContent = `${s}s`;
        }, 200);
        timer = setTimeout(() => finish(null), seconds * 1000);
      }
    });
  }

  const timerHtml = (seconds) => `
    <div class="timer" aria-hidden="true">
      <svg class="timer-ring" viewBox="0 0 24 24"><circle class="ring-track" cx="12" cy="12" r="10"/><circle class="ring-fill" cx="12" cy="12" r="10" pathLength="1"/></svg>
      <span class="time-left">${seconds}s</span>
    </div>`;

  // A thin ring that drains smoothly; over the last 5 seconds its colour eases from green to amber.
  // With reduced motion it drains in one step per second instead of gliding.
  function startRing(seconds) {
    const c = screen.querySelector(".ring-fill");
    if (!c || typeof c.animate !== "function") return () => {};
    const ms = seconds * 1000;
    const a = c.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: 1 }],
      { duration: ms, easing: RM() ? `steps(${seconds}, end)` : "linear", fill: "forwards" });
    const warm = Math.min(5, seconds) * 1000;
    const b = c.animate([{ stroke: "#2f7a4a" }, { stroke: "#d4912a" }],
      { duration: warm, delay: ms - warm, easing: "linear", fill: "both" });
    return () => { a.pause(); b.pause(); };
  }

  // ---------- assignment ----------
  // Within each of the four types, the four stories get one of each combination:
  // female + pressure line, female without, male + pressure line, male without.
  // That gives exactly 8 female / 8 male and 8 with / 8 without, balanced within each gender.
  function assignVersions() {
    const byType = {};
    SCENARIOS.forEach((sc) => (byType[sc.type] ||= []).push(sc));
    const out = [];
    if (SIZE.perType === 4) {
      const combos = [
        { gender: "female", pressure: true }, { gender: "female", pressure: false },
        { gender: "male", pressure: true }, { gender: "male", pressure: false }
      ];
      Object.values(byType).forEach((group) => {
        const c = shuffle(combos);
        group.forEach((sc, i) => out.push({ scenario: sc, ...c[i] }));
      });
    } else {
      // short: two stories per type, one female and one male; the added context goes to the woman in
      // two types and to the man in the other two, so each gender gets 2 with and 2 without.
      shuffle(Object.values(byType)).forEach((group, t) => {
        const [x, y] = shuffle(group);
        const fp = t % 2 === 0;
        out.push({ scenario: x, gender: "female", pressure: fp }, { scenario: y, gender: "male", pressure: !fp });
      });
    }
    return shuffle(out);
  }

  // ---------- Module A ----------
  async function moduleA(plan) {
    await infoScreen({
      eyebrow: "Part 1 of 4 · Quick verdicts",
      title: `${plan.length} short stories`,
      body: `<p>Each story is about an invented person who did something wrong. Rate how much blame they deserve, from 1 (none) to 7 (total).</p>
             <p>${VERDICT_SECONDS ? `Each story stays up for ${VERDICT_SECONDS} seconds at most. Go with your first reaction.` : "There is no timer. Take the time you need."}</p>`,
      button: "Start"
    });

    const results = [];
    for (let i = 0; i < plan.length; i++) {
      const p = plan[i];
      const s = p.scenario;
      const text = storyOf(s, p.gender, p.pressure);
      show(`
        <div class="panel verdict">
          <div class="verdict-top">
            <p class="eyebrow">Story ${i + 1} of ${plan.length}</p>
            ${VERDICT_SECONDS ? timerHtml(VERDICT_SECONDS) : ""}
          </div>
          <p class="story">${esc(text)}</p>
          <h2 class="prompt">${esc(fill(BLAME_PROMPT, s, p.gender))}</h2>
          ${scaleButtons(BLAME_SCALE.min, BLAME_SCALE.max, BLAME_SCALE.minLabel, BLAME_SCALE.maxLabel)}
        </div>`, { focus: false });
      const r = await awaitScale({ seconds: VERDICT_SECONDS });
      results.push({ id: s.id, type: s.type, gender: p.gender, pressure: p.pressure, rating: r.value, rt: r.rt });
      tick();
      await wait(150);
    }
    return results;
  }

  // ---------- Module B: Brief IAT ----------
  function buildTrials(rightSide, leftSide, count, groupOnlyFirst) {
    // rightSide / leftSide: { group, trait } word lists (trait may be null for the warm-up).
    const trials = [];
    let last = null;
    const draw = (list, side, kind) => {
      let w;
      do { w = pick(list); } while (w === last && list.length > 1);
      last = w;
      return { word: w, side, kind };
    };
    const fromGroups = () => Math.random() < 0.5
      ? draw(rightSide.group, "I", "group") : draw(leftSide.group, "E", "group");
    const fromTraits = () => Math.random() < 0.5
      ? draw(rightSide.trait, "I", "trait") : draw(leftSide.trait, "E", "trait");

    for (let i = 0; i < count; i++) {
      if (!rightSide.trait) trials.push(fromGroups());
      else if (i < groupOnlyFirst) trials.push(fromGroups());
      else trials.push((i - groupOnlyFirst) % 2 === 0 ? fromGroups() : fromTraits());
    }
    return trials;
  }

  function labelHtml(parts) {
    return parts.map((p, i) =>
      `${i ? '<span class="or">or</span>' : ""}<span class="lab lab-${p.kind}">${esc(p.label)}</span>`).join("");
  }

  async function blockIntro(title, left, right) {
    return infoScreen({
      eyebrow: "Part 2 of 4 · Word pairing",
      title,
      body: `
        <div class="pair-preview">
          <div><kbd>E</kbd> <span class="muted">left</span><div class="pair-labels">${labelHtml(left)}</div></div>
          <div><kbd>I</kbd> <span class="muted">right</span><div class="pair-labels">${labelHtml(right)}</div></div>
        </div>
        <p class="hint">Go as fast as you can. A wrong key shows a red ✕; press the right one to go on.</p>`,
      button: "Start"
    });
  }

  function runBlock(trials, left, right, { onLostFocus } = {}) {
    show(`
      <div class="iat">
        <div class="iat-labels">
          <div class="iat-side left"><kbd>E</kbd><div class="pair-labels">${labelHtml(left)}</div></div>
          <div class="iat-side right"><kbd>I</kbd><div class="pair-labels">${labelHtml(right)}</div></div>
        </div>
        <div class="iat-stage" aria-live="off">
          <div class="iat-word"></div>
          <div class="iat-x" aria-hidden="true">✕</div>
          <div class="iat-faster">Faster</div>
        </div>
        <div class="iat-buttons">
          <button class="iat-btn" data-side="E" aria-label="Left (E)">E</button>
          <button class="iat-btn" data-side="I" aria-label="Right (I)">I</button>
        </div>
      </div>`, { focus: false });

    const wordEl = screen.querySelector(".iat-word");
    const xEl = screen.querySelector(".iat-x");
    const fasterEl = screen.querySelector(".iat-faster");

    return new Promise((resolve) => {
      const out = [];
      let i = -1, start = 0, error = false, accepting = false, slowTimer = null;

      const lost = () => { if (onLostFocus) onLostFocus(); };
      const onVis = () => { if (document.hidden) lost(); };
      window.addEventListener("blur", lost);
      document.addEventListener("visibilitychange", onVis);

      const next = async () => {
        i++;
        if (i >= trials.length) {
          cleanup();
          resolve(out);
          return;
        }
        wordEl.textContent = "";
        xEl.classList.remove("on"); fasterEl.classList.remove("on");
        await wait(250);
        const t = trials[i];
        wordEl.textContent = t.word;
        wordEl.className = `iat-word kind-${t.kind}`;
        if (!RM()) wordEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 80, easing: "linear" });
        error = false;
        requestAnimationFrame(() => {
          start = performance.now();
          accepting = true;
          slowTimer = setTimeout(() => fasterEl.classList.add("on"), PAIRING.slowPromptMs);
        });
      };

      let lastPulse = 0;
      const pulse = (side) => {
        const now = performance.now();
        if (RM() || now - lastPulse < 340) return;      // never more than ~3 a second
        lastPulse = now;
        const b = screen.querySelector(`.iat-btn[data-side="${side}"]`);
        if (b) b.animate([{ opacity: .9, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.05)" }],
          { duration: 300, easing: EASE_OUT, pseudoElement: "::after" });
      };
      const respond = (side) => {
        pulse(side);
        if (!accepting) return;
        const t = trials[i];
        if (side !== t.side) {
          error = true;
          xEl.classList.add("on");
          return;
        }
        accepting = false;
        clearTimeout(slowTimer);
        out.push({ index: i, word: t.word, kind: t.kind, latency: performance.now() - start, error });
        next();
      };

      const onKey = (e) => {
        const k = e.key.toLowerCase();
        if (k === "e" || k === "i") { e.preventDefault(); respond(k.toUpperCase()); }
      };
      const btns = screen.querySelectorAll(".iat-btn");
      const onBtn = (e) => { e.preventDefault(); respond(e.currentTarget.dataset.side); };
      btns.forEach((b) => b.addEventListener("pointerdown", onBtn));
      document.addEventListener("keydown", onKey);

      function cleanup() {
        document.removeEventListener("keydown", onKey);
        window.removeEventListener("blur", lost);
        document.removeEventListener("visibilitychange", onVis);
        clearTimeout(slowTimer);
      }

      next();
    });
  }

  async function moduleB() {
    const G = PAIRING.groups;
    await infoScreen({
      eyebrow: "Part 2 of 4 · Word pairing",
      title: "Sort words, fast",
      body: `<p class="hint">Why this is here: the essay argues that expectations about who should take charge and who should care for others shape how we judge women who take charge. This task is a rough, noisy check of those word associations, not a verdict on you.</p>
             <p>Words will appear one at a time. Press <kbd>I</kbd> for words that belong to the groups on the right. Press <kbd>E</kbd> for words that belong to the groups on the left.</p>
             <p>Go as fast as you can. If you press the wrong key, a red ✕ appears and you must press the right one.</p>
             <p class="hint">On a phone or tablet, tap the left and right buttons instead.</p>`,
      button: "Start the warm-up"
    });

    // Warm-up (not scored)
    const W = PAIRING.warmup;
    const wl = [{ label: W.b.label, kind: "group" }], wr = [{ label: W.a.label, kind: "group" }];
    await runBlock(buildTrials({ group: W.a.words, trait: null }, { group: W.b.words, trait: null }, SIZE.warmup, 0), wl, wr);
    tick();

    const consistent = {
      key: "consistent",
      title: "Block: Women + Nurturing",
      right: [{ label: G.women.label, kind: "group" }, { label: G.nurturing.label, kind: "trait" }],
      left: [{ label: G.men.label, kind: "group" }, { label: G.dominant.label, kind: "trait" }],
      trials: () => buildTrials({ group: G.women.words, trait: G.nurturing.words }, { group: G.men.words, trait: G.dominant.words }, SIZE.block, 4)
    };
    const inconsistent = {
      key: "inconsistent",
      title: "Block: Women + Dominant",
      right: [{ label: G.women.label, kind: "group" }, { label: G.dominant.label, kind: "trait" }],
      left: [{ label: G.men.label, kind: "group" }, { label: G.nurturing.label, kind: "trait" }],
      trials: () => buildTrials({ group: G.women.words, trait: G.dominant.words }, { group: G.men.words, trait: G.nurturing.words }, SIZE.block, 4)
    };

    // Half the people get the Women + Dominant block first.
    const order = Math.random() < 0.5 ? [consistent, inconsistent] : [inconsistent, consistent];
    let lostFocus = false;
    const all = [];
    for (let b = 0; b < order.length; b++) {
      const blk = order[b];
      await blockIntro(`Round ${b + 1} of 2`, blk.left, blk.right);
      const res = await runBlock(blk.trials(), blk.left, blk.right, { onLostFocus: () => (lostFocus = true) });
      res.forEach((r) => all.push({ ...r, block: blk.key }));
      tick();
    }
    return { trials: all, lostFocus, order: order.map((o) => o.key) };
  }

  // ---------- Module C ----------
  async function moduleC() {
    await infoScreen({
      eyebrow: "Part 3 of 4 · First impressions",
      title: `${SIZE.impressions === 6 ? "Six" : "Four"} people, one word each`,
      body: `<p>You'll read ${SIZE.impressions === 6 ? "six" : "four"} short descriptions. For each one, tap the option that fits better.</p>
             <p>${IMPRESSION_SECONDS ? `Each stays up for ${IMPRESSION_SECONDS} seconds. If time runs out, that one isn't counted.` : "There is no timer."}</p>`,
      button: "Start"
    });

    const n = SIZE.impressions;
    const genders = shuffle(Array.from({ length: n }, (_, i) => (i < n / 2 ? "female" : "male")));
    const items = shuffle(IMPRESSIONS).slice(0, n).map((it, i) => ({ item: it, gender: genders[i] }));
    const out = [];
    for (let i = 0; i < items.length; i++) {
      const { item, gender } = items[i];
      const opts = shuffle([
        { v: "complicated", label: "A complicated person" },
        { v: "bad", label: "Just a bad person" }
      ]);
      show(`
        <div class="panel verdict">
          <div class="verdict-top">
            <p class="eyebrow">Person ${i + 1} of ${items.length}</p>
            ${IMPRESSION_SECONDS ? timerHtml(IMPRESSION_SECONDS) : ""}
          </div>
          <p class="story">${esc(fill(item.text, item, gender))}</p>
          <h2 class="prompt">Which fits better?</h2>
          <div class="choice-row">
            ${opts.map((o) => `<button class="pill pill-outline choice" data-v="${o.v}">${o.label}</button>`).join("")}
          </div>
        </div>`, { focus: false });

      const r = await new Promise((resolve) => {
        const start = performance.now();
        const left = screen.querySelector(".time-left");
        const stopRing = IMPRESSION_SECONDS ? startRing(IMPRESSION_SECONDS) : () => {};
        const cd = IMPRESSION_SECONDS ? setInterval(() => {
          left.textContent = `${Math.max(0, Math.ceil(IMPRESSION_SECONDS - (performance.now() - start) / 1000))}s`;
        }, 200) : null;
        const t = IMPRESSION_SECONDS ? setTimeout(() => { clearInterval(cd); stopRing(); resolve(null); }, IMPRESSION_SECONDS * 1000) : null;
        screen.querySelectorAll(".choice").forEach((b) => b.addEventListener("click", () => {
          clearTimeout(t); clearInterval(cd); stopRing(); resolve(b.dataset.v);
        }, { once: true }));
      });
      out.push({ id: item.id, gender, choice: r });
      tick();
      await wait(150);
    }
    return out;
  }

  // ---------- Module E ----------
  async function moduleE() {
    await infoScreen({
      eyebrow: "Part 4 of 4 · What I say",
      title: "Last part: your views",
      body: `<p>You'll see ${SIZE.statements * 2 + 1} statements. Say how much you agree with each. There's no time limit.</p>`,
      button: "Start"
    });

    const answers = {};
    // full: all statements; short: half, balanced across the two kinds
    const pickKind = (k) => shuffle(STATEMENTS.filter((x) => x.kind === k)).slice(0, SIZE.statements);
    const list = shuffle(pickKind("hostile").concat(pickKind("benevolent"))).map((s) => ({ ...s, ...STATEMENT_SCALE }));
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      show(`
        <div class="panel">
          <p class="eyebrow">Statement ${i + 1} of ${list.length + 1}</p>
          <h1 class="question">“${esc(s.text)}”</h1>
          ${scaleButtons(s.min, s.max, s.minLabel, s.maxLabel)}
        </div>`, { focus: false });
      answers[s.id] = (await awaitScale()).value;
      tick();
      await wait(120);
    }
    const q = EQUAL_BLAME_STATEMENT;
    show(`
      <div class="panel">
        <p class="eyebrow">Statement ${list.length + 1} of ${list.length + 1}</p>
        <h1 class="question">“${esc(q.text)}”</h1>
        ${scaleButtons(q.min, q.max, q.minLabel, q.maxLabel)}
      </div>`, { focus: false });
    const equal = (await awaitScale()).value;
    tick();
    return { answers, equal };
  }

  // ---------- Scoring ----------
  function score(data) {
    const R = {};

    // Module A
    const answered = data.verdicts.filter((v) => v.rating !== null);
    const timedOut = data.verdicts.length - answered.length;
    const cell = (g, p) => answered.filter((v) => v.gender === g && (p === undefined || v.pressure === p)).map((v) => v.rating);

    if (timedOut > data.verdicts.length / 4) {
      R.A = { usable: false, reason: `${timedOut} of ${data.verdicts.length} stories timed out, so there aren't enough answers to read.` };
    } else {
      const G = Stats.welchInterval([{ xs: cell("female"), sign: +1 }, { xs: cell("male"), sign: -1 }]);
      const mN = cell("male", false), mS = cell("male", true), fN = cell("female", false), fS = cell("female", true);
      const C = Stats.welchInterval([{ xs: mN, sign: +1 }, { xs: mS, sign: -1 }, { xs: fN, sign: -1 }, { xs: fS, sign: +1 }]);
      const dropM = mN.length && mS.length ? Stats.mean(mN) - Stats.mean(mS) : null;
      const dropF = fN.length && fS.length ? Stats.mean(fN) - Stats.mean(fS) : null;
      R.A = {
        usable: !!G, reason: G ? null : "Not enough answers to read.",
        G, C, dropM, dropF,
        meanF: Stats.mean(cell("female")), meanM: Stats.mean(cell("male")),
        answered: answered.length, total: data.verdicts.length, timedOut,
        same: answered.length > 0 && answered.every((v) => v.rating === answered[0].rating)
      };
    }

    // Module B
    if (data.pairing.lostFocus) {
      R.B = { usable: false, reason: "The page lost focus during the word pairing, so that part can't be read." };
    } else {
      R.B = Stats.iatD(data.pairing.trials);
    }

    // Module C
    const comp = (g) => data.impressions.filter((x) => x.gender === g && x.choice === "complicated").length;
    const answeredC = (g) => data.impressions.filter((x) => x.gender === g && x.choice !== null).length;
    R.C = { female: comp("female"), male: comp("male"), answeredF: answeredC("female"), answeredM: answeredC("male") };

    // Module E
    // The attitude statements are provisional stand-ins, so they are not scored or banded.
    R.E = { equal: data.statements.equal };

    return R;
  }

  // ---------- Results ----------
  function rangeBar({ est, lo, hi, min, max, leftLabel, rightLabel, title }) {
    const clamp = (x) => Math.max(min, Math.min(max, x));
    const pos = (x) => ((clamp(x) - min) / (max - min)) * 100;
    const zero = pos(0);
    return `
      <figure class="range" aria-label="${esc(title)}: ${fmt(est)}, range ${fmt(lo)} to ${fmt(hi)}">
        <div class="range-track">
          <div class="range-zero" style="left:${zero}%"></div>
          <div class="range-span" style="left:${pos(lo)}%; width:${Math.max(0.5, pos(hi) - pos(lo))}%; --o:${pos(hi) - pos(lo) > 0.5 ? Math.max(0, Math.min(100, ((pos(est) - pos(lo)) / (pos(hi) - pos(lo))) * 100)).toFixed(1) : 50}%"></div>
          <div class="range-dot" style="left:${pos(est)}%"></div>
        </div>
        <figcaption class="range-ends"><span>← ${esc(leftLabel)}</span><span>${esc(rightLabel)} →</span></figcaption>
      </figure>`;
  }

  // How a backstory moved blame, in words: "lowered your blame by 1.5 points"
  const effect = (drop) => drop > 0.05 ? `lowered your blame by ${fmt1(drop)} points`
    : drop < -0.05 ? `raised your blame by ${fmt1(-drop)} points`
    : "barely changed your blame";

  function resultsHtml(R) {
    const blocks = [];
    const q = EQUAL_BLAME_STATEMENT;

    // 1. Your ratings (A): a description of your answers, never a diagnosis
    if (!R.A.usable) {
      blocks.push(`<section class="result"><h2>Your ratings</h2><p>${esc(R.A.reason)}</p></section>`);
    } else {
      const { G } = R.A;
      const base = `Based on the ${R.A.answered} of ${R.A.total} stories you answered${R.A.timedOut ? ` (${R.A.timedOut} ran out of time and aren't counted)` : ""}.`;
      let reading, bar = "";
      if (R.A.same) reading = `You used the same rating, ${fmt1(R.A.meanF)}, for every story, so there is no gap to describe.`;
      else if (Math.abs(R.A.meanF - R.A.meanM) < 0.05) reading = `Your two averages matched this time: ${fmt1(R.A.meanF)} out of 7 for the women and for the men.`;
      else {
        reading = `You gave the characters in these two sets of stories different average ratings: ${fmt1(R.A.meanF)} out of 7 for the women and ${fmt1(R.A.meanM)} for the men. The stories differed too, so we can't tell what caused the gap.`;
        if (G && G.hi - G.lo > 0.01) bar = rangeBar({ est: G.est, lo: G.lo, hi: G.hi, min: -3, max: 3, leftLabel: "Harsher on the men", rightLabel: "Harsher on the women", title: "Difference between your two averages" });
      }
      blocks.push(`
        <section class="result">
          <h2>Your ratings</h2>
          <p class="reading">${reading}</p>
          ${bar}
          <p class="small">${base} The shaded band shows how much the difference could move given how your answers varied; it is not a measure of bias.</p>
        </section>`);

      if (R.A.dropM !== null && R.A.dropF !== null) {
        blocks.push(`
          <section class="result">
            <h2>Added context</h2>
            <p class="reading">In half the stories we added one line of context: a fear, a pressure or a reason. For the men, it ${effect(R.A.dropM)}. For the women, it ${effect(R.A.dropF)}.</p>
            <p class="small">The kind of context changed from story to story, so treat this as a question for you, not a finding.</p>
          </section>`);
      }
    }

    // Word pairing (B)
    if (!R.B.usable) {
      blocks.push(`<section class="result"><h2>Word pairing</h2><p>${esc(R.B.reason)}</p></section>`);
    } else {
      const B = R.B;
      let reading;
      if (!(B.lo > 0 || B.hi < 0) || Math.abs(B.d) < 0.15) reading = "Little or no difference in how fast you sorted the two pairings.";
      else {
        const size = Math.abs(B.d);
        const pairing = B.d > 0
          ? "when women were paired with nurturing words and men with dominant words"
          : "when women were paired with dominant words and men with nurturing words";
        reading = `${size < 0.35 ? "Slightly" : size < 0.65 ? "Moderately" : "Much"} faster ${pairing}.`;
      }
      blocks.push(`
        <section class="result">
          <h2>Word pairing</h2>
          <p class="reading">${reading}</p>
          ${rangeBar({ est: B.d, lo: B.lo, hi: B.hi, min: -1.5, max: 1.5, leftLabel: "Faster: women + dominant", rightLabel: "Faster: women + nurturing", title: "Word pairing" })}
          <p class="small">Speed of sorting words is not the same as judging people. This kind of score changes a lot if you take it again.</p>
        </section>`);
    }

    // First impressions (C): only answers given in time are counted
    const cline = (n, of, who) => of ? `${n} of the ${of} ${who} you answered` : `none of the ${who} (all ran out of time)`;
    blocks.push(`
      <section class="result">
        <h2>First impressions</h2>
        <p class="reading">You called ${cline(R.C.female, R.C.answeredF, "women")} “a complicated person,” and ${cline(R.C.male, R.C.answeredM, "men")}.</p>
        <p class="small">The descriptions were different people, and there were only ${(R.C.answeredF + R.C.answeredM) > 4 ? "three" : "two"} of each. This is an observation, not a score.</p>
      </section>`);

    // What you said
    blocks.push(`
      <section class="result">
        <h2>What you said</h2>
        <p class="reading">On “${esc(q.text)}” you answered ${R.E.equal} of ${q.max}. The other statements are provisional stand-ins for a validated scale, so this page doesn't score them.</p>
      </section>`);

    return `
      <div class="results">
        <h1>Your results</h1>
        <ul class="fixed-lines">
          <li>This is practice, not a diagnosis. It cannot tell you whether you are prejudiced.</li>
          <li>Each story had a female and a male version with different details. You saw only one version of each, so a gap can hint at a pattern but can't prove what caused it.</li>
          <li>Scores from one sitting can change a lot if you take it again.</li>
        </ul>
        ${blocks.join("")}
        <aside class="limits">
          <strong>Honest limits.</strong> One person's answers are noisy. The word-pairing task has about .50 test-retest reliability. The attitude statements are not a validated scale. The characters are invented, so none of this is about your favorite show.
        </aside>
        <section class="result result-profile">
          <h2>Take it back to your next TV debate</h2>
          <p class="reading">You don't have to like every character. Try giving the one you dislike the kind of explanation you give the one you like, then describe your favorite's choices as plainly.</p>
        </section>
        <div class="results-actions">
          <button class="pill pill-filled" id="to-reveal">Rate a matched story</button>
          <a class="pill pill-outline" href="solution.html">See how to break the habit</a>
        </div>
      </div>`;
  }

  // ---------- Reveal ----------
  function reveal(data) {
    // Prefer stories the person answered.
    const pool = shuffle(data.verdicts.filter((v) => v.rating !== null).concat(data.verdicts.filter((v) => v.rating === null)));
    let idx = 0, token = 0;

    const render = () => {
      const my = ++token;
      const v = pool[idx % pool.length];
      const s = SCENARIOS.find((x) => x.id === v.id);
      const other = v.gender === "female" ? "male" : "female";
      const text = (g) => esc(storyOf(s, g, v.pressure)).replace(new RegExp(`\\b${esc(s[g])}\\b`, "g"), `<mark>${esc(s[g])}</mark>`);
      show(`
        <div class="reveal">
          <h1>Here is one story you rated, and its match.</h1>
          <p class="lede-sm">You saw only one version. In the match, the person, the gender and the details change, but the offense and the reason stay as close as we could make them. Seeing the first can shape your second answer, so treat this as practice.</p>
          <div class="twins">
            <article class="twin">
              <p class="eyebrow">What you saw</p>
              <p class="story">${text(v.gender)}</p>
              <p class="twin-rating">${v.rating === null ? "You ran out of time on this one." : `Your blame rating: <strong>${v.rating}</strong> of 7`}</p>
            </article>
            <article class="twin twin-other">
              <p class="eyebrow">The matched story</p>
              <p class="story">${text(other)}</p>
              <p class="twin-rating muted">A similar offense, for a similar reason, by a ${other === "female" ? "woman" : "man"}.</p>
              <h2 class="prompt">${esc(fill(BLAME_PROMPT, s, other))}</h2>
              ${scaleButtons(BLAME_SCALE.min, BLAME_SCALE.max, BLAME_SCALE.minLabel, BLAME_SCALE.maxLabel)}
              <p class="twin-compare reading" aria-live="polite"></p>
            </article>
          </div>
          <p class="reading">What would you keep, change or need to know before you judged either of them?</p>
          <div class="results-actions">
            <button class="pill pill-outline" id="another">Another story</button>
            <a class="pill pill-filled" href="solution.html">See how to break the habit</a>
          </div>
        </div>`, { curtain: true });
      awaitScale().then(({ value }) => {
        const out = screen.querySelector(".twin-compare");
        if (!out || my !== token) return;
        out.textContent = v.rating === null
          ? `You gave ${s[other]} ${value} of 7.`
          : value === v.rating
            ? `You gave ${s[v.gender]} and ${s[other]} the same rating: ${value} of 7.`
            : `You gave ${s[v.gender]} ${v.rating} and ${s[other]} ${value}. What made the difference for you?`;
        screen.querySelectorAll(".twin-other .scale-btn").forEach((b) => (b.disabled = true));
      });
      document.getElementById("another").addEventListener("click", () => { idx++; render(); });
      if (RM()) return;
      // the two cards slide together, then the twin turns over and its names cross-fade
      const [mine, twin] = screen.querySelectorAll(".twin");
      mine.animate([{ opacity: 0, transform: "translateX(-28px)" }, { opacity: 1, transform: "none" }], { duration: 600, delay: 500, easing: EASE_OUT, fill: "backwards" });
      twin.animate([{ opacity: 0, transform: "translateX(28px)" }, { opacity: 1, transform: "none" }], { duration: 600, delay: 500, easing: EASE_OUT, fill: "backwards" });
      twin.animate([{ transform: "perspective(1100px) rotateY(0deg)" }, { transform: "perspective(1100px) rotateY(90deg)", offset: .5 }, { transform: "perspective(1100px) rotateY(0deg)" }],
        { duration: 900, delay: 1250, easing: EASE_IO, composite: "add" });
    };
    render();
  }

  // ---------- Run ----------
  async function run() {
    progressWrap.hidden = true;
    if (location.hash === "#quick" || location.hash === "#short") { startTest("short"); return; }
    show(`
      <div class="panel info">
        <h1>How do you judge a character who does something wrong?</h1>
        <p class="lede-sm">You don't need to know any shows. Everything runs in your browser; nothing is saved or sent.</p>
        <div class="routes">
          <button class="route route-main" id="route-short"><strong>Quick test</strong><span>About 5 minutes: 8 stories, a short word-sorting task, four first impressions and 7 statements.</span></button>
          <button class="route" id="route-full"><strong>Full test</strong><span>About 10 minutes: 16 stories, a word-sorting task, six first impressions and 13 statements.</span></button>
        </div>
      </div>`);
    const pickRoute = await new Promise((res) => {
      document.getElementById("route-short").addEventListener("click", () => res("short"), { once: true });
      document.getElementById("route-full").addEventListener("click", () => res("full"), { once: true });
    });
    if (pickRoute === "short") history.replaceState(null, "", "#quick");
    startTest(pickRoute);
  }

  async function startTest(kind) {
    SIZE = SIZES[kind]; done = 0; bar.style.transform = "translateX(-100%)";
    VERDICT_SECONDS = T.verdictSeconds; IMPRESSION_SECONDS = T.impressionSeconds;
    progressWrap.hidden = true;
    const ready = infoScreen({
      title: `The ${SIZE.name}: about ${SIZE.minutes} minutes.`,
      body: `<p>You will read short stories about invented people and give quick answers. There are no right answers, and nothing is saved with your name.</p>
             <p class="hint"><strong>Content note:</strong> some stories describe crimes, including killings and violence in families.</p>
             <div class="timer-choice">
               <label class="switch"><input type="checkbox" id="timer-on" checked> <span>Timer on</span></label>
               <p class="hint" id="timer-note">Recommended. Stories move on after ${T.verdictSeconds} seconds, so you answer with your first reaction.</p>
             </div>
             <p class="hint">Everything runs in your browser. Nothing is sent anywhere. You can leave at any time.</p>`,
      button: "Start"
    });
    // The timer is on by default. Turning it off is allowed, with a note on why it matters.
    const box = document.getElementById("timer-on"), note = document.getElementById("timer-note");
    box.addEventListener("change", () => {
      box.nextElementSibling.textContent = box.checked ? "Timer on" : "Timer off";
      note.classList.toggle("warn", !box.checked);
      note.textContent = box.checked
        ? `Recommended. Stories move on after ${T.verdictSeconds} seconds, so you answer with your first reaction.`
        : "With the timer off, you have time to think about the politically correct answer instead of your honest one. Please still answer with your first reaction, without stopping to think.";
    });
    await ready;
    if (!document.getElementById("timer-on")?.checked) { VERDICT_SECONDS = null; IMPRESSION_SECONDS = null; }
    progressWrap.hidden = false;
    app.classList.add("running");

    const data = { device: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "phone" : "computer" };
    data.verdicts = await moduleA(assignVersions());
    data.pairing = await moduleB();
    data.impressions = await moduleC();
    data.statements = await moduleE();

    tick(1);
    app.classList.remove("running");
    const R = score(data);
    show(resultsHtml(R));
    if (!RM() && window.Motion) {
      screen.querySelectorAll(".range").forEach((r) => {
        r.classList.add("wait");
        window.Motion.when(r, () => { r.classList.remove("wait"); r.classList.add("draw"); });
      });
    }
    const toReveal = document.getElementById("to-reveal");
    toReveal.addEventListener("click", () => {
      if (RM()) { reveal(data); return; }
      toReveal.disabled = true;
      const res = screen.firstElementChild;
      res.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: EASE_IO, fill: "forwards" });
      setTimeout(() => reveal(data), 600);   // a deliberate pause before the reveal
    });
  }

  run();
})();
