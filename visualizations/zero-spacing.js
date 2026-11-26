// Spacing between zeros: a histogram of the normalized gaps between consecutive zeros of ζ (from this
// site's table of the first 10,000), against the GUE random-matrix prediction and against independent
// random points (Poisson). A second view shows Montgomery's pair correlation: the gaps between *all* pairs
// of zeros up to distance 3, against 1 − (sin πu/πu)².
// Illustrates: the zeros repel each other. Very small gaps are rare, as for eigenvalues of random Hermitian
// matrices, and unlike independent random points, where small gaps are the most common.
//
// options: { range: "1-1000" | "1-10000" | "5001-10000", mode: "spacing" | "pairs" }
//
// The GUE spacing curve is the Wigner surmise, an approximation (see js/math/spacing.js); the pair
// correlation curve is exact for GUE. Test hook: the canvas carries
// data-map='{"l","t","w","h","xmin","xmax","ymin","ymax"}' and data-bars='[…]' (the histogram heights).

import { spacings, pairDifferences, densityHistogram, wignerGUE, poissonSpacing, montgomery, integrate, mean } from "../js/math/spacing.js";
import { responsiveCanvas, onThemeChange, tokens, full } from "./lib/chart.js";
import { loadZeros } from "./lib/zeros-data.js";

const RANGES = { "1-1000": [0, 1000], "1-10000": [0, 10000], "5001-10000": [5000, 10000] };
const RANGE_LABELS = { "1-1000": "zeros 1–1,000", "1-10000": "zeros 1–10,000", "5001-10000": "zeros 5,001–10,000" };
const MODES = { spacing: "gaps to the next zero", pairs: "all pairs (pair correlation)" };
const X_MAX = 3;
const BINS = 30;
const SMALL = 0.25; // "small gap" threshold for the readout (spacing view)
const NEAR = 0.5; // pair-correlation readout: pairs closer than this
const Y_MAX = { spacing: 1.2, pairs: 1.6 };

export function mount(container, options = {}) {
  let range = options.range in RANGES ? options.range : "1-10000";
  let mode = options.mode in MODES ? options.mode : "spacing";
  let zeros = null, loadError = null, destroyed = false;
  let stats = null, hoverBin = null, geo = null;

  // ---- DOM
  const rangeRow = document.createElement("div");
  rangeRow.className = "viz-controls";
  const rangeButtons = Object.keys(RANGES).map((key) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = RANGE_LABELS[key];
    b.addEventListener("click", () => { range = key; update(); });
    return b;
  });
  rangeRow.append(...rangeButtons);
  const modeRow = document.createElement("div");
  modeRow.className = "viz-controls";
  const modeButtons = Object.keys(MODES).map((key) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = MODES[key];
    b.addEventListener("click", () => { mode = key; update(); });
    return b;
  });
  modeRow.append(...modeButtons);
  const legend = document.createElement("div");
  legend.className = "viz-legend";
  const readout = document.createElement("p");
  readout.className = "viz-readout";
  readout.setAttribute("aria-live", "polite");
  container.append(rangeRow, modeRow);
  const chart = responsiveCanvas(container, { height: 300, onResize: () => draw() });
  container.append(legend, readout);

  // ---- statistics for the current range and mode
  function compute() {
    if (!zeros) return;
    const [from, to] = RANGES[range];
    if (mode === "spacing") {
      const s = spacings(zeros, from, to);
      let mi = 0;
      for (let i = 1; i < s.length; i++) if (s[i] < s[mi]) mi = i;
      stats = {
        bars: densityHistogram(s, X_MAX, BINS),
        count: s.length,
        mean: mean(s),
        small: s.filter((v) => v < SMALL).length / s.length,
        min: { value: s[mi], n: from + mi + 1, g1: zeros[from + mi], g2: zeros[from + mi + 1] },
      };
    } else {
      const d = pairDifferences(zeros, from, to, X_MAX);
      const n = to - from;
      const w = X_MAX / BINS;
      const counts = new Float64Array(BINS);
      for (const v of d) { const k = Math.floor(v / w); if (k < BINS) counts[k]++; }
      stats = {
        bars: Float64Array.from(counts, (c) => c / (n * w)), // pairs per zero per unit distance
        count: n,
        pairs: d.length,
        near: d.filter((v) => v < NEAR).length / (n * NEAR),
      };
    }
  }

  const curves = () =>
    mode === "spacing"
      ? [{ f: wignerGUE, color: 0, name: "GUE prediction (Wigner surmise, an approximation)" }, { f: poissonSpacing, color: 2, name: "independent random points (Poisson)", dashed: true }]
      : [{ f: montgomery, color: 0, name: "GUE / Montgomery: 1 − (sin πu/πu)²" }, { f: () => 1, color: 2, name: "independent random points: 1", dashed: true }];

  function draw() {
    if (!chart.width) return;
    const { ctx, width: W, height: H } = chart;
    const tk = tokens();
    const pad = { l: 40, r: 12, t: 12, b: 30 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const yMax = Y_MAX[mode];
    const toX = (x) => pad.l + (x / X_MAX) * pw;
    const toY = (y) => pad.t + ((yMax - y) / yMax) * ph;
    geo = { pad, pw };
    chart.canvas.dataset.map = JSON.stringify({ l: pad.l, t: pad.t, w: pw, h: ph, xmin: 0, xmax: X_MAX, ymin: 0, ymax: yMax });
    ctx.clearRect(0, 0, W, H);
    ctx.font = tk.font;
    ctx.lineWidth = 1;

    // grid
    ctx.fillStyle = tk.muted;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let v = 0; v <= yMax + 1e-9; v += 0.4) {
      ctx.strokeStyle = tk.border;
      ctx.globalAlpha = v === 0 ? 1 : 0.6;
      line(ctx, pad.l, Math.round(toY(v)) + 0.5, pad.l + pw, Math.round(toY(v)) + 0.5);
      ctx.globalAlpha = 1;
      ctx.fillText(v.toFixed(1), pad.l - 6, toY(v));
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let v = 0; v <= X_MAX; v += 0.5) ctx.fillText(String(v), toX(v), pad.t + ph + 6);
    ctx.textAlign = "right";
    ctx.fillText(mode === "spacing" ? "gap (average gap = 1) →" : "distance (average gap = 1) →", pad.l + pw, pad.t + ph + 18);

    // histogram
    if (stats) {
      chart.canvas.dataset.bars = JSON.stringify([...stats.bars].map((v) => Number(v.toFixed(4))));
      const w = X_MAX / BINS;
      for (let k = 0; k < BINS; k++) {
        const v = Math.min(stats.bars[k], yMax);
        ctx.fillStyle = tk.series[0];
        ctx.globalAlpha = k === hoverBin ? 0.55 : 0.28;
        const x0 = toX(k * w), x1 = toX((k + 1) * w);
        ctx.fillRect(x0 + 0.5, toY(v), Math.max(1, x1 - x0 - 1), toY(0) - toY(v));
      }
      ctx.globalAlpha = 1;
    }
    // prediction curves
    for (const c of curves()) {
      ctx.strokeStyle = tk.series[c.color];
      ctx.lineWidth = 2.25;
      ctx.setLineDash(c.dashed ? [6, 4] : []);
      ctx.beginPath();
      for (let i = 0; i <= 300; i++) {
        const x = (X_MAX * i) / 300;
        const X = toX(x), Y = toY(Math.min(c.f(x), yMax));
        if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    legend.replaceChildren(bar(mode === "spacing" ? "the zeros (histogram)" : "the zeros: pairs per zero per unit distance"), ...curves().map((c) => key(c.color, c.name, c.dashed)));
    renderReadout();
    chart.canvas.setAttribute("aria-label", `Histogram of ${mode === "spacing" ? "normalized gaps between consecutive zeros" : "distances between all pairs of zeros up to 3"} for ${RANGE_LABELS[range]}, against the random-matrix (GUE) prediction and independent random points. ${readout.textContent}`);
  }

  function renderReadout() {
    if (loadError) { readout.textContent = `The table of zeros could not be loaded (${loadError}).`; return; }
    if (!stats) { readout.textContent = "Loading the table of zeros…"; return; }
    const pct = (v) => `${(100 * v).toFixed(1)}%`;
    let text;
    if (mode === "spacing") {
      const m = stats.min;
      text = `${RANGE_LABELS[range]}: ${full(stats.count)} gaps, average ${stats.mean.toFixed(3)} after normalizing. ` +
        `Gaps smaller than ${SMALL}: ${(100 * stats.small).toFixed(2)}% of them; GUE (surmise) predicts ${pct(integrate(wignerGUE, 0, SMALL))}, ` +
        `independent random points ${pct(1 - Math.exp(-SMALL))}. Smallest gap: ${m.value.toFixed(3)}, between zeros #${full(m.n)} and #${full(m.n + 1)} ` +
        `(t = ${m.g1.toFixed(4)} and ${m.g2.toFixed(4)}).`;
    } else {
      text = `${RANGE_LABELS[range]}: ${full(stats.pairs)} pairs of zeros less than 3 apart. ` +
        `Pairs closer than ${NEAR}, per zero per unit distance: ${stats.near.toFixed(3)}; Montgomery's curve gives ` +
        `${(integrate(montgomery, 1e-9, NEAR) / NEAR).toFixed(3)}, independent random points 1.`;
    }
    if (hoverBin !== null) {
      const w = X_MAX / BINS;
      text += ` Bar ${(hoverBin * w).toFixed(1)}–${((hoverBin + 1) * w).toFixed(1)}: height ${stats.bars[hoverBin].toFixed(3)}.`;
    }
    readout.textContent = text;
  }

  function key(i, text, dashed) {
    const s = document.createElement("span");
    const k = document.createElement("span");
    k.className = dashed ? "key dashed" : "key";
    k.style.borderTopColor = `var(--series-${i + 1})`;
    s.append(k, text);
    return s;
  }
  function bar(text) {
    const s = document.createElement("span");
    const k = document.createElement("span");
    Object.assign(k.style, { display: "inline-block", width: "0.8rem", height: "0.7rem", marginRight: "0.4rem", background: "var(--series-1)", opacity: "0.35", verticalAlign: "middle" });
    s.append(k, text);
    return s;
  }

  function update() {
    rangeButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(Object.keys(RANGES)[i] === range)));
    modeButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(Object.keys(MODES)[i] === mode)));
    hoverBin = null;
    compute();
    draw();
  }

  chart.canvas.addEventListener("pointermove", (e) => {
    if (!geo || !stats) return;
    const px = e.clientX - chart.canvas.getBoundingClientRect().left;
    const k = Math.floor(((px - geo.pad.l) / geo.pw) * BINS);
    const next = k >= 0 && k < BINS ? k : null;
    if (next !== hoverBin) { hoverBin = next; draw(); }
  });
  chart.canvas.addEventListener("pointerleave", () => { hoverBin = null; draw(); });
  const stopTheme = onThemeChange(() => draw());

  update();
  loadZeros().then(
    (d) => { if (!destroyed) { zeros = d.zeros; update(); } },
    (e) => { if (!destroyed) { loadError = e.message; draw(); } },
  );

  return {
    destroy() {
      destroyed = true;
      stopTheme();
      chart.destroy();
      container.replaceChildren();
    },
  };
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
