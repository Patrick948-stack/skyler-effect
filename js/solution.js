// Solution page: builds the habit loop, stat tiles, actions and test cards from window.SITE.solution (data/solution.json + links from data/sources.json).
// Tiles are plain SVG/CSS. Bars fill and numbers count up when scrolled into view;
// with reduced motion everything is drawn in its final state.

(async () => {
  const root = document.getElementById("solution");
  const D = window.SITE && window.SITE.solution;
  if (!D) { root.innerHTML = `<p>data/site-data.js is missing. Run <code>python3 tools/build-data.py</code>.</p>`; return; }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- icons ----------
  const ICON = {
    people: '<circle cx="9" cy="8" r="3.2"/><circle cx="16.5" cy="9" r="2.6"/><path d="M3.5 19c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5M14 14.3c.8-.3 1.6-.4 2.5-.4 2.3 0 4 1.4 4.5 4.1"/>',
    arc: '<path d="M4 18c2-8 6-12 11-12"/><path d="M12 3.5 15.5 6 12 8.8"/><circle cx="4" cy="18" r="1.6"/>',
    respect: '<path d="m12 3.5 2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.4 6.9 19.1l1-5.6-4.1-4 5.7-.8z"/>',
    spark: '<path d="M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3"/>',
    clipboard: '<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5M8.5 13l2.3 2.3L15.5 10.5"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1.2 1.2L6.8 5M3.5 12l1.2 1.2L6.8 11M3.5 18l1.2 1.2L6.8 17"/>',
    face: '<circle cx="12" cy="12" r="8.5"/><circle cx="9" cy="10.5" r=".9"/><circle cx="15" cy="10.5" r=".9"/><path d="M9 15h6"/>',
    test: '<path d="M8 3h8M10 3v6l-5 9.5A1.7 1.7 0 0 0 6.5 21h11a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/>',
    // the four habit-loop steps on the laptop screen
    catch: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    ask: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.4"/><circle cx="12" cy="16.8" r=".6" fill="currentColor"/>',
    stepin: '<circle cx="12" cy="5" r="2.2"/><path d="M12 7.5v6l-3 6.5M12 13.5l3 6.5M8 10.5h8"/>',
    stop: '<circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>',
    train: '<path d="M2.5 9 12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v4.5c1.5 1.6 3.3 2.4 5.5 2.4s4-.8 5.5-2.4V11M21.5 9v5"/>',
    chart: '<path d="M4 20V4M4 20h16"/><rect x="7" y="12" width="3" height="6" rx=".5"/><rect x="12" y="8" width="3" height="10" rx=".5"/><rect x="17" y="5" width="3" height="13" rx=".5"/>',
    go: '<circle cx="12" cy="12" r="8.5"/><path d="m10 8.5 5 3.5-5 3.5z"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4.5h11l-2.2 3.8L16 12H5"/>',
    compare: '<rect x="3.5" y="5" width="7" height="14" rx="1.5"/><rect x="13.5" y="5" width="7" height="14" rx="1.5"/><path d="M12 3v18"/>',
    motive: '<circle cx="10.5" cy="10.5" r="6"/><path d="m20 20-5-5"/><path d="M10.5 8v3M10.5 13.2v.1"/>',
    repeat: '<path d="M4 11a7 7 0 0 1 12.5-4.3L19 9"/><path d="M19 4.5V9h-4.5"/><path d="M20 13a7 7 0 0 1-12.5 4.3L5 15"/><path d="M5 19.5V15h4.5"/>'
  };
  const icon = (name, cls = "icon") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICON[name] || ""}</svg>`;

  // ---------- numbers that count up ----------
  const countable = (value) => esc(value).replace(/\d+(?:\.\d+)?/g, (m) =>
    `<span class="num" data-to="${m}" data-dec="${(m.split(".")[1] || "").length}">${m}</span>`);

  // ---------- tile drawings ----------
  const VIS = {
    "dots-46x2": () => {
      let c = "";
      for (let r = 0; r < 2; r++) for (let i = 0; i < 46; i++)
        c += `<circle class="dot ${r === 0 ? "hi" : ""}" cx="${5 + i * 10}" cy="${r ? 32 : 10}" r="3.6" style="--d:${(i * 12)}ms"/>`;
      return `<svg viewBox="0 0 462 44" class="viz">${c}</svg>
        <div class="viz-legend"><span><i class="sw hi"></i>workshop 46</span><span><i class="sw"></i>none 46</span></div>`;
    },
    "line-drop": () => `
      <svg viewBox="0 0 220 84" class="viz">
        <line class="axis" x1="10" y1="66" x2="210" y2="66"/>
        <polyline class="draw" points="10,18 110,56 210,56" pathLength="1"/>
        <circle class="pt" cx="110" cy="56" r="4"/><circle class="pt" cx="210" cy="56" r="4"/>
        <text x="10" y="82" class="tick">wk 0</text><text x="110" y="82" class="tick" text-anchor="middle">wk 4</text><text x="210" y="82" class="tick" text-anchor="end">wk 8</text>
      </svg>`,
    "five-dots": () => `<svg viewBox="0 0 220 40" class="viz">${[0, 1, 2, 3, 4].map((i) =>
      `<circle class="dot hi big" cx="${22 + i * 44}" cy="20" r="12" style="--d:${i * 120}ms"/>`).join("")}</svg>`,
    "late-dot": () => `
      <svg viewBox="0 0 220 60" class="viz">
        <line class="axis" x1="10" y1="30" x2="210" y2="30"/>
        <circle class="pt" cx="10" cy="30" r="4"/>
        <circle class="dot hi big late" cx="206" cy="30" r="9"/>
        <text x="10" y="56" class="tick">training</text><text x="210" y="56" class="tick" text-anchor="end">2 years</text>
      </svg>`,
    "two-bars": (t) => {
      const [a, b] = t.bars, max = Math.max(a, b);
      const bar = (v, x, lab, cls) => `<rect class="bar ${cls}" x="${x}" y="${66 - 56 * v / max}" width="56" height="${56 * v / max}" rx="4"/>
        <text x="${x + 28}" y="82" class="tick" text-anchor="middle">${lab}</text>`;
      return `<svg viewBox="0 0 220 86" class="viz">${bar(a, 40, "control", "")}${bar(b, 124, "clips", "hi")}</svg>`;
    },
    gauge: (t) => {
      const v = t.gauge, r = 70, cx = 110, cy = 80;
      const pt = (f) => [cx - r * Math.cos(Math.PI * f), cy - r * Math.sin(Math.PI * f)];
      const [x1, y1] = pt(0), [x2, y2] = pt(1), [xv, yv] = pt(v);
      return `<svg viewBox="0 0 220 96" class="viz">
        <path class="track" d="M${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2}"/>
        <path class="arc" d="M${x1} ${y1} A${r} ${r} 0 0 1 ${xv.toFixed(1)} ${yv.toFixed(1)}" pathLength="1"/>
        <text x="${x1}" y="94" class="tick" text-anchor="middle">0</text><text x="${x2}" y="94" class="tick" text-anchor="middle">1</text>
      </svg>`;
    },
    figures: (t) => {
      const person = (x) => `<g transform="translate(${x} 0)"><circle cx="10" cy="7" r="5"/><path d="M2 38V24a8 8 0 0 1 16 0v14z"/></g>`;
      let men = "", fill = "";
      for (let i = 0; i < 10; i++) { men += person(i * 22); fill += person(i * 22); }
      return `<svg viewBox="0 0 220 40" class="viz">
        <defs><clipPath id="fig-clip"><rect class="clip" x="0" y="0" width="${(t.filled / 10) * 220 - 2}" height="40"/></clipPath></defs>
        <g class="fig-empty">${men}</g><g class="fig-full" clip-path="url(#fig-clip)">${fill}</g>
      </svg>`;
    },
    "split-bar": (t) => `
      <div class="split"><span class="split-a" style="--w:${t.split}%"></span><span class="split-b"></span></div>
      <div class="viz-legend"><span><i class="sw hi"></i>${t.split}%</span><span><i class="sw"></i>${100 - t.split}%</span></div>`,
    "arrow-up": (t) => `
      <svg viewBox="0 0 220 86" class="viz">
        <rect class="bar" x="40" y="${70 - 60 * t.from / t.to}" width="52" height="${60 * t.from / t.to}" rx="4"/>
        <rect class="bar hi" x="128" y="10" width="52" height="60" rx="4"/>
        <path class="arrow" d="M96 ${70 - 60 * t.from / t.to - 6} L124 14 M114 14 h10 v10"/>
        <text x="66" y="84" class="tick" text-anchor="middle">${t.from}%</text><text x="154" y="84" class="tick" text-anchor="middle">${t.to}%</text>
      </svg>`,
    "labeled-bars": (t) => `<div class="hbars">${t.bars.map((b, i) => `
      <div class="hbar"><span class="hbar-label">${esc(b.label)}</span>
        <span class="hbar-track"><span class="hbar-fill ${i === 0 ? "hi" : ""}" style="--w:${b.value}%"></span></span>
        <span class="hbar-val">${b.value}%</span></div>`).join("")}</div>`
  };

  // ---------- evidence cards: why the recommendation might work ----------
  const EV = {
    // clustered bars: share who picked each candidate, judged alone vs together
    joint: () => {
      const base = 170, k = 1.9, W = 46;
      const bar = (x, v, who, score, cls, d) => `
        <rect class="hb ${cls}" x="${x}" y="${base - v * k}" width="${W}" height="${v * k}" rx="6" style="--d:${d}ms"/>
        <text x="${x + W / 2}" y="${base - v * k - 8}" class="val ${cls}" text-anchor="middle">${v}%</text>
        <text x="${x + W / 2}" y="${base + 17}" class="who" text-anchor="middle">${who}</text>
        <text x="${x + W / 2}" y="${base + 31}" class="tick" text-anchor="middle">scored ${score}</text>`;
      return `<svg viewBox="0 0 320 230" class="viz ev-chart" role="img" aria-label="Judged alone: the man who scored 9 was picked by 65%, the woman who scored 10 by 44%. Judged together: the man by 3%, the woman by 57%. The average score was 10.">
        <line class="axis" x1="0" y1="${base}" x2="320" y2="${base}"/>
        ${bar(22, 65, "Man", 9, "m", 0)}${bar(74, 44, "Woman", 10, "hi", 120)}
        ${bar(190, 3, "Man", 9, "m", 300)}${bar(242, 57, "Woman", 10, "hi", 420)}
        <text x="70" y="222" class="grp" text-anchor="middle">Judged alone</text>
        <text x="238" y="222" class="grp" text-anchor="middle">Judged together</text>
      </svg>
      <p class="ev-key">Share who picked each candidate. The average score was 10.</p>`;
    },
    // 17 methods tested, the 8 that reduced bias ticked
    methods: () => {
      let c = "";
      for (let i = 0; i < 17; i++) {
        const row = i < 9 ? 0 : 1, col = row ? i - 9 : i, x = (row ? 39 : 20) + col * 38, y = row ? 92 : 50, hi = i < 8;
        c += `<g class="mth ${hi ? "hi" : ""}" style="--d:${i * 45}ms"><circle cx="${x}" cy="${y}" r="15"/>${hi ? `<path d="M${x - 6} ${y} l4 4.5 8-9"/>` : ""}</g>`;
      }
      return `<svg viewBox="0 0 340 130" class="viz ev-chart ev-methods" role="img" aria-label="17 methods tested; 8 reduced bias.">
        <text x="20" y="18" class="val hi">8 of 17 worked</text>${c}
      </svg>
      <p class="ev-key">Each circle is one method tested. Ticked: it reduced bias.</p>`;
    },
    // before/after dumbbells: women's share of hires, workshop vs control departments (axis 20-60%)
    dumbbell: () => {
      const X = (v) => 100 + (v - 20) * 5.5;          // 20% -> 100, 60% -> 320
      return `<svg viewBox="0 0 340 168" class="viz ev-chart ev-db" role="img" aria-label="Women's share of new hires. Workshop departments: 32% before, about 18 points more after. Control departments: 33% before, 32% after.">
        ${[20, 30, 40, 50, 60].map((v) => `<line class="grid" x1="${X(v)}" y1="20" x2="${X(v)}" y2="138"/><text x="${X(v)}" y="156" class="tick" text-anchor="middle">${v}%</text>`).join("")}
        <text x="0" y="57" class="grp hi">Workshop</text>
        <line class="db hi" x1="${X(32)}" y1="52" x2="${X(50)}" y2="52"/>
        <circle class="db-a" cx="${X(32)}" cy="52" r="7"/><circle class="db-b hi" cx="${X(50)}" cy="52" r="9"/>
        <text x="${X(32)}" y="80" class="tick" text-anchor="middle">32%</text>
        <text x="${X(50)}" y="34" class="val hi" text-anchor="middle">+18 pts</text>
        <text x="0" y="115" class="grp">Control</text>
        <circle class="db-a" cx="${X(33)}" cy="110" r="7"/><circle class="db-b" cx="${X(32)}" cy="110" r="7"/>
        <text x="${X(33) + 18}" y="115" class="val">33% → 32%</text>
      </svg>
      <p class="ev-key"><span class="db-dot a"></span>before <span class="db-dot b"></span>after · women's share of new hires</p>`;
    },
    // two bars from data: e.bars [{label, value, text, hi}], scaled to e.max
    pair: (e) => {
      const base = 150, H = 120, W = 84, xs = [62, 194];
      return `<svg viewBox="0 0 340 186" class="viz ev-chart" role="img" aria-label="${esc(e.bars.map((b) => `${b.label}: ${b.text}`).join(", "))}">
        <line class="axis" x1="0" y1="${base}" x2="340" y2="${base}"/>
        ${e.bars.map((b, i) => { const h = H * b.value / e.max, x = xs[i], c = b.hi ? "hi" : "m";
          return `<rect class="hb ${c}" x="${x}" y="${base - h}" width="${W}" height="${h}" rx="6" style="--d:${i * 150}ms"/>
            <text x="${x + W / 2}" y="${base - h - 10}" class="val ${b.hi ? "hi" : ""}" text-anchor="middle">${esc(b.text)}</text>
            <text x="${x + W / 2}" y="${base + 22}" class="grp" text-anchor="middle">${esc(b.label)}</text>`; }).join("")}
      </svg>
      <p class="ev-key">${esc(e.key)}</p>`;
    },
    // a #1 medal: which films topped the critics' scores
    rank: () => `<div class="ev-rank" role="img" aria-label="Highest average Metacritic score: films by women directors and women of color directors.">
        <span class="medal">#1</span>
        <span class="rank-text"><b>Highest average Metacritic score</b>on the Inclusion List</span>
      </div>`,
    // two bars: interventions that still worked
    fade: () => {
      const base = 170, H = 140, W = 78;
      return `<svg viewBox="0 0 320 230" class="viz ev-chart" role="img" aria-label="Interventions that worked: 9 of 9 right after, 0 of 9 hours to days later.">
        <line class="axis" x1="0" y1="${base}" x2="320" y2="${base}"/>
        <rect class="hb hi" x="52" y="${base - H}" width="${W}" height="${H}" rx="6"/>
        <text x="${52 + W / 2}" y="${base - H - 10}" class="val hi" text-anchor="middle">9 of 9</text>
        <rect class="hb ghost" x="190" y="${base - H}" width="${W}" height="${H}" rx="6"/>
        <rect class="hb m" x="190" y="${base - 3}" width="${W}" height="3" rx="1.5"/>
        <text x="${190 + W / 2}" y="${base - H - 10}" class="val" text-anchor="middle">0 of 9</text>
        <text x="${52 + W / 2}" y="${base + 22}" class="grp" text-anchor="middle">Right after</text>
        <text x="${190 + W / 2}" y="${base + 22}" class="grp" text-anchor="middle">Hours to days later</text>
      </svg>
      <p class="ev-key">Interventions that still reduced bias.</p>`;
    }
  };
  const evCard = (e) => `
    <article class="tile ev">
      <h3 class="ev-cap">${esc(e.caption)}</h3>
      <div class="ev-viz">${EV[e.kind](e)}</div>
      <p class="ev-mean">${esc(e.meaning)}</p>
      <p class="src">${e.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join(" · ")}</p>
      <span class="tile-sweep" aria-hidden="true"></span>
    </article>`;

  const sourcesHtml = (list) => `<p class="src">${list.map((s) =>
    `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join(" · ")}</p>`;

  const tile = (t) => `
    <article class="tile">
      <p class="big">${countable(t.value)}</p>
      <p class="tile-label">${esc(t.label)}</p>
      <div class="tile-viz">${(VIS[t.visual] || (() => ""))(t)}</div>
      ${sourcesHtml(t.sources)}
      <span class="tile-sweep" aria-hidden="true"></span>
    </article>`;

  // ---------- page ----------
  const Y = D.you, I = D.industry;

  // ---------- laptop scene: a streaming-style home screen for the four steps ----------
  const STEP_ICONS = ["flag", "compare", "motive", "repeat"];
  const stepName = (s) => esc(s.title.replace(/[.:]$/, ""));
  const IMG = "../assets/images/";
  const NAV = [["Home", "../index.html"], ["Test", "test.html"], ["Issue", "issue.html"], ["Solution", "solution.html"], ["More", "more.html"]];
  const episode = (s, i) => `
    <li><button class="ep" type="button" data-i="${i}" aria-pressed="${i === 0}">
      <span class="ep-n">${String(i + 1).padStart(2, "0")}</span>
      <span class="ep-icon">${icon(STEP_ICONS[i], "icon")}</span>
      <span class="ep-body"><span class="ep-name">${stepName(s)}</span><span class="ep-text">${esc(s.text)}</span>
      <span class="ep-bar"><span class="ep-fill"></span></span></span>
    </button></li>`;
  const laptopScene = () => `
    <figure class="lap-scene" aria-label="${esc(Y.title)}">
      <div class="lap">
        <picture>
          <source media="(min-width: 701px)" sizes="140vw"
                  srcset="${IMG}laptop-wide.webp 768w, ${IMG}laptop-wide@2x.webp 1536w">
          <img class="lap-img" sizes="100vw" src="${IMG}laptop-tall.webp"
               srcset="${IMG}laptop-tall.webp 512w, ${IMG}laptop-tall@2x.webp 1024w"
               alt="A laptop on a table showing a streaming-style screen with the four steps: Spot red flags, Compare side by side, Read her motive, Repeat it.">
        </picture>
        <span class="lap-glow" aria-hidden="true"></span>
        <div class="lap-screen">
          <div class="scr">
            <div class="scr-bg" aria-hidden="true"></div>
            <div class="scr-top">
              <span class="scr-logo">The Skyler Effect</span>
              <nav class="scr-nav" aria-label="Screen menu">${NAV.map(([n, h]) => `<a href="${h}"${n === "Solution" ? ' aria-current="page"' : ""}>${n}</a>`).join("")}</nav>
              <a class="scr-pill scr-green" href="test.html">Take the test</a>
            </div>
            <div class="scr-hero">
              <p class="scr-tag">${esc(Y.eyebrow)}</p>
              <p class="scr-title">${esc(Y.title)}</p>
              <p class="scr-line" aria-live="polite">${esc(Y.loop[0].text)}</p>
              <div class="scr-btns">
                <button class="scr-pill scr-green js-play" type="button"><span aria-hidden="true">▶</span> Play</button>
                <a class="scr-pill scr-white" href="#why"><span aria-hidden="true">↓</span> Why it works</a>
              </div>
            </div>
            <button class="scr-bigplay js-play" type="button" aria-label="Play"><span aria-hidden="true">▶</span></button>
            <ol class="scr-eps">${Y.loop.map(episode).join("")}</ol>
          </div>
          <span class="lap-notch" aria-hidden="true"></span>
        </div>
      </div>
      <ol class="lap-steps">${Y.loop.map(episode).join("")}</ol>
    </figure>`;

  // ---------- clapperboard scene: "Decide first" checklist of the three tests ----------
  const slateScene = () => `
    <figure class="slate-scene">
      <div class="slate-stage">
      <img class="slate-img" sizes="(min-width: 1100px) 1040px, 100vw" src="${IMG}clapperboard.webp"
           srcset="${IMG}clapperboard.webp 768w, ${IMG}clapperboard@2x.webp 1536w"
           alt="A film clapperboard with a checklist of three tests for film makers.">
      <div class="clap-layers" aria-hidden="true" hidden>
        <img class="clap-patch" alt="" data-src="${IMG}clapper/patch.webp">
        <img class="clap-stick" alt="" data-src="${IMG}clapper/stick.webp">
        <img class="clap-plate" alt="" data-src="${IMG}clapper/plate.webp">
      </div>
      <div class="slate">
        <p class="slate-top">${esc(Y.decideFirst.label)}</p>
        <ul class="slate-list">${I.tests.map((t, i) => `
          <li><a href="#test-${i}"><svg class="slate-box" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="2"/><path class="slate-tick" pathLength="1" d="M6.5 12.5l3.8 3.8L18 7.5" style="--d:${0.35 + i * 0.6}s"/></svg><span>${esc(t.name)}</span></a></li>`).join("")}
        </ul>
      </div>
      </div>
    </figure>`;

  root.innerHTML = `
    <h1 class="page-title sol-title">The Solution</h1>

    <details class="industry-more audience-more">
    <summary><span>${esc(Y.summary)}</span><small>${esc(Y.summaryLine)}</small></summary>
    <section class="half">
      <p class="eyebrow-dark">${esc(Y.eyebrow)}</p>
      <h2 class="page-title">${esc(Y.title)}</h2>

      ${laptopScene()}

      <h2 class="sub-title" id="why">${esc(Y.tilesTitle)}</h2>
      <p class="why-text">${esc(Y.why)}</p>
      <p class="tiles-note">${esc(Y.whyNote)}</p>
      <div class="tiles ev-grid">${Y.evidence.map(evCard).join("")}</div>

    </section>
    </details>

    <details class="industry-more">
    <summary><span>${esc(I.summary)}</span><small>What studios, writers' rooms and reviewers could change</small></summary>
    <section class="half industry">
      <p class="eyebrow-dark">${esc(I.eyebrow)}</p>
      <h2 class="page-title">${esc(I.title)}</h2>
      <ol class="actions">
        ${I.actions.map((a) => `
          <li class="action">
            ${icon(a.icon)}
            <p><strong>${esc(a.title)}</strong>${a.text ? " " + esc(a.text) : ""}</p>
            ${a.tests ? `<div class="test-cards">${I.tests.map((t, i) => `
              <a class="test-card" id="test-${i}" href="${esc(t.url)}" target="_blank" rel="noopener">
                ${icon("test", "icon sm")}<strong>${esc(t.name)}</strong><span>${esc(t.text)}</span>
              </a>`).join("")}</div>${slateScene()}` : ""}
            ${a.evidence ? `<div class="action-ev">${evCard(a.evidence)}</div>` : ""}
          </li>`).join("")}
      </ol>

    </section>
    </details>`;

  if (window.Practice) root.querySelectorAll("[data-practice]").forEach(window.Practice.mount);

  // ---------- laptop scene behaviour ----------
  const STEP_MS = 3500;
  const eps = [...root.querySelectorAll(".ep")];
  const line = root.querySelector(".scr-line");
  let sel = 0, playing = false, playTimer = null;
  function select(i, mode = "still") {         // mode: "still" | "play"
    sel = i;
    line.textContent = Y.loop[i].text;
    eps.forEach((b) => {
      const j = Number(b.dataset.i), fill = b.querySelector(".ep-fill");
      b.setAttribute("aria-pressed", String(j === i));
      b.classList.toggle("on", j === i);
      fill.style.transition = "none";
      if (mode === "play") {
        fill.style.transform = `scaleX(${j < i ? 1 : 0})`;
        if (j === i) { fill.getBoundingClientRect(); fill.style.transition = `transform ${STEP_MS}ms linear`; fill.style.transform = "scaleX(1)"; }
      } else fill.style.transform = `scaleX(${j === i ? 1 : 0})`;
    });
  }
  function stop() { playing = false; clearTimeout(playTimer); root.querySelector(".lap-scene").classList.remove("playing"); }
  function play() {
    if (reduced) { select((sel + 1) % Y.loop.length); return; }   // reduced motion: one step per press, nothing runs on its own
    stop(); playing = true;
    root.querySelector(".lap-scene").classList.add("playing");
    let i = 0;
    const next = () => {
      select(i, "play");
      playTimer = setTimeout(() => { i++; if (i < Y.loop.length) next(); else stop(); }, STEP_MS);
    };
    next();
  }
  root.querySelectorAll(".js-play").forEach((b) => b.addEventListener("click", play));
  eps.forEach((b) => {
    const go = () => { stop(); select(Number(b.dataset.i)); };
    b.addEventListener("click", go);
    b.addEventListener("mouseenter", () => { if (window.matchMedia("(hover: hover)").matches) go(); });
  });
  select(0);
  root.querySelector('a[href="#why"]').addEventListener("click", (e) => {
    e.preventDefault();
    document.getElementById("why").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  });

  // ---------- animate on scroll ----------
  const tiles = root.querySelectorAll(".tile");
  const slateEl = root.querySelector(".slate-scene");
  const lapEl = root.querySelector(".lap-scene");
  if (window.Motion) window.Motion.scan(root);
  if (reduced || !("IntersectionObserver" in window)) {
    tiles.forEach((t) => t.classList.add("in", "still"));
    slateEl.classList.add("in", "still");
    lapEl.classList.add("powered");
    return;
  }
  root.classList.add("animated");
  const when = window.Motion ? window.Motion.when : (el, fn) => {
    const o = new IntersectionObserver(([en]) => { if (en.isIntersecting) { o.disconnect(); fn(el); } }); o.observe(el);
  };

  // Laptop: rises in (shared reveal), then the screen powers on, a soft glow spills onto the table,
  // the title rises and the episode tiles slide in from the right.
  when(lapEl, () => setTimeout(() => lapEl.classList.add("powered"), 450));

  // Clapperboard: the stick snaps shut (120 ms), settles, the board shakes 2 px, then the ticks begin.
  (() => {
    const layers = slateEl.querySelector(".clap-layers");
    const stage = slateEl.querySelector(".slate-stage");
    const imgs = [...layers.querySelectorAll("img")];
    let ready = false;
    const loaded = Promise.all(imgs.map((im) => { im.src = im.dataset.src; return im.decode ? im.decode() : Promise.resolve(); }))
      .then(() => { layers.hidden = false; ready = true; }, () => {});
    // wait for the cut-out layers (at most 1.5 s) so a slow phone still gets the snap, not just the shake
    const settle = Promise.race([loaded, new Promise((r) => setTimeout(r, 1500))]);
    when(slateEl, () => settle.then(() => setTimeout(() => {
      const stick = layers.querySelector(".clap-stick");
      const shake = () => {
        stage.animate([{ transform: "none" }, { transform: "translateX(-2px)" }, { transform: "translateX(2px)" }, { transform: "translateX(-1px)" }, { transform: "none" }],
          { duration: 180, easing: "linear" });
        setTimeout(() => slateEl.classList.add("in"), 140);
      };
      if (!ready) { shake(); return; }
      const A = "9.83deg";
      stick.animate([
        { transform: "rotate(0deg)", easing: "cubic-bezier(.55,0,1,.45)" },
        { transform: `rotate(${A})`, offset: .55, easing: "ease-out" },
        { transform: "rotate(9.2deg)", offset: .78, easing: "ease-in-out" },
        { transform: `rotate(${A})` }
      ], { duration: 220, fill: "forwards" });
      setTimeout(shake, 120);
    }, 350)));
  })();
  const countUp = (el) => {
    // hold the final number's own width so the "%" beside it never moves
    el.style.minWidth = el.getBoundingClientRect().width + "px";
    el.style.textAlign = "right";
    const to = parseFloat(el.dataset.to), dec = Number(el.dataset.dec), t0 = performance.now(), dur = 1100;
    const stepFn = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = (to * e).toFixed(dec);
      if (p < 1) requestAnimationFrame(stepFn);
    };
    requestAnimationFrame(stepFn);
  };
  tiles.forEach((t) => when(t, (el, delay) => {
    setTimeout(() => {
      el.classList.add("in");
      el.querySelectorAll(".num").forEach(countUp);
      setTimeout(() => el.classList.add("swept"), 1250);
    }, delay || 0);
  }));
})();
