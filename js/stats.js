// Scoring maths for the test. Plain functions, no page code.
// Formulas follow the "Scoring and evaluation" and "Answer key" sections of the design spec.

const Stats = (() => {
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

  // Sample variance (n - 1).
  const variance = (xs) => {
    if (xs.length < 2) return NaN;
    const m = mean(xs);
    return xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1);
  };

  const sd = (xs) => Math.sqrt(variance(xs));

  // ---- Student t quantile, via the regularized incomplete beta function ----
  function logGamma(x) {
    const c = [76.18009172947146, -86.50532032941677, 24.01409824083091,
      -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    let y = x, tmp = x + 5.5;
    tmp -= (x + 0.5) * Math.log(tmp);
    let ser = 1.000000000190015;
    for (const ci of c) ser += ci / ++y;
    return -tmp + Math.log(2.5066282746310005 * ser / x);
  }

  function betacf(a, b, x) {
    const MAXIT = 200, EPS = 3e-12, FPMIN = 1e-300;
    let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= MAXIT; m++) {
      const m2 = 2 * m;
      let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return h;
  }

  function incBeta(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }

  // P(T <= t) for t >= 0
  const tCdf = (t, df) => 1 - 0.5 * incBeta(df / 2, 0.5, df / (df + t * t));

  // Two-sided critical value, e.g. tCrit(0.95, 12.4) ≈ 2.17
  function tCrit(level, df) {
    const target = 1 - (1 - level) / 2;
    let lo = 0, hi = 200;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (tCdf(mid, df) < target) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  // Interval for a sum of independent cell means with signs (+1 / -1),
  // using a Welch–Satterthwaite degrees of freedom. Two cells = the usual Welch interval.
  function welchInterval(cells, level = 0.95) {
    // cells: [{ xs: [...], sign: +1 | -1 }]
    if (cells.some((c) => c.xs.length < 2)) return null;
    const est = cells.reduce((a, c) => a + c.sign * mean(c.xs), 0);
    const parts = cells.map((c) => variance(c.xs) / c.xs.length);
    const se2 = parts.reduce((a, b) => a + b, 0);
    const se = Math.sqrt(se2);
    if (se === 0) return { est, lo: est, hi: est, se: 0, df: Infinity };
    const df = se2 ** 2 / parts.reduce((a, p, i) => a + p ** 2 / (cells[i].xs.length - 1), 0);
    const t = tCrit(level, df);
    return { est, lo: est - t * se, hi: est + t * se, se, df };
  }

  // ---- Module B: Brief IAT D score (Nosek et al. 2014 rules) ----
  // trials: [{ block: "consistent" | "inconsistent", index, latency }]
  // `latency` is time to the correct key (error trials keep their correction time).
  function iatD(trials, { bootstraps = 2000 } = {}) {
    const scored = trials.filter((t) => t.index >= 4 && t.latency <= 10000);
    if (!scored.length) return { usable: false, reason: "No word-pairing answers were recorded." };

    const fast = scored.filter((t) => t.latency < 300).length / scored.length;
    if (fast > 0.10) return { usable: false, reason: "More than 10% of answers were faster than 300 ms, so the word pairing can't be read." };

    const recode = (ms) => Math.min(2000, Math.max(400, ms));
    const cons = scored.filter((t) => t.block === "consistent").map((t) => recode(t.latency));
    const inc = scored.filter((t) => t.block === "inconsistent").map((t) => recode(t.latency));
    if (cons.length < 2 || inc.length < 2) return { usable: false, reason: "Not enough word-pairing answers to read." };

    const dOf = (a, b) => {
      const s = sd(a.concat(b));
      return s === 0 ? 0 : (mean(b) - mean(a)) / s;
    };
    const d = dOf(cons, inc);

    // Bootstrap: resample the person's own trials within each block.
    const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
    const boots = [];
    for (let i = 0; i < bootstraps; i++) {
      const a = cons.map(() => pick(cons));
      const b = inc.map(() => pick(inc));
      boots.push(dOf(a, b));
    }
    boots.sort((x, y) => x - y);
    const lo = boots[Math.floor(0.025 * boots.length)];
    const hi = boots[Math.ceil(0.975 * boots.length) - 1];

    return { usable: true, d, lo, hi, meanConsistent: mean(cons), meanInconsistent: mean(inc) };
  }

  return { mean, variance, sd, tCrit, welchInterval, iatD };
})();
