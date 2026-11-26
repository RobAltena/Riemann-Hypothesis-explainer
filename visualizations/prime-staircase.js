// Prime-counting staircase π(x) against Gauss's Li(x) and the cruder x/ln x.
// Illustrates: jagged up close, smooth from afar; Li(x) tracks π(x) far more closely than x/ln x.
// "Differences" view plots Li(x) − π(x) and x/ln x − π(x) directly, so the size of each error is visible.
//
// options: { xMax: 1000, lookup: 1000, view: "counts" | "differences" }
// Li(x) here is the offset integral ∫₂ˣ dt/ln t (js/math/primes.js `Li`).

import { primesUpTo, Li } from "../js/math/primes.js";
import { tokens, responsiveCanvas, onThemeChange, niceTicks, compact, full, spreadLabels } from "./lib/chart.js";

const X_MIN = 100;
const X_LIMIT = 1e7;
const M = { left: 56, right: 96, top: 14, bottom: 30 };

export function mount(container, options = {}) {
  let xMax = clamp(Math.round(options.xMax ?? 1000), X_MIN, X_LIMIT);
  let lookup = clamp(Math.round(options.lookup ?? xMax), 2, X_LIMIT);
  let view = options.view === "differences" ? "differences" : "counts";
  let hoverX = null;

  // ---- primes, grown on demand
  let primes = new Uint32Array(0);
  let primesTo = 0;
  const ensurePrimes = (n) => {
    if (n <= primesTo) return;
    primesTo = Math.min(X_LIMIT, Math.max(n, primesTo * 10, 1e5));
    primes = Uint32Array.from(primesUpTo(primesTo));
  };
  const pi = (x) => {
    let lo = 0, hi = primes.length; // count of primes ≤ x
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (primes[mid] <= x) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const xOverLog = (x) => x / Math.log(x);

  // ---- DOM
  const controls = document.createElement("div");
  controls.className = "viz-controls";
  const range = Object.assign(document.createElement("input"), { type: "range", min: "2", max: "7", step: "0.05" });
  range.setAttribute("aria-label", "Largest x shown (logarithmic slider)");
  const rangeOut = document.createElement("output");
  const rangeLabel = labelWrap("Show x up to", range, rangeOut);
  const lookupInput = Object.assign(document.createElement("input"), { type: "number", min: "2", max: String(X_LIMIT), step: "1" });
  const lookupLabel = labelWrap("Look up x =", lookupInput);
  const countsBtn = toggle("Counts");
  const diffBtn = toggle("Differences");
  const group = document.createElement("span");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", "View");
  group.append(countsBtn, diffBtn);
  controls.append(rangeLabel, lookupLabel, group);

  const legend = document.createElement("div");
  legend.className = "viz-legend";
  const readout = document.createElement("p");
  readout.className = "viz-readout";
  readout.setAttribute("aria-live", "polite");

  container.append(controls);
  const chart = responsiveCanvas(container, { height: 320, onResize: () => draw() });
  container.append(legend, readout);

  // ---- geometry helpers (valid after layout())
  let g = null;
  function layout() {
    const w = chart.width, h = chart.height;
    const pw = Math.max(40, w - M.left - M.right);
    const ph = h - M.top - M.bottom;
    const samples = Math.max(2, Math.round(pw));
    const xs = Array.from({ length: samples + 1 }, (_, i) => 2 + ((xMax - 2) * i) / samples);
    let series, y0, y1;
    if (view === "counts") {
      series = [
        { name: "π(x)", color: 0, values: xs.map(pi), step: true },
        { name: "Li(x)", color: 1, values: xs.map(Li) },
        { name: "x/ln x", color: 2, values: xs.map(xOverLog), dashed: true },
      ];
      y0 = 0;
      y1 = Math.max(...series.map((s) => s.values.at(-1))) * 1.06;
    } else {
      // Differences need π exactly at each sample; sample densely enough to catch the jumps at small x.
      series = [
        { name: "Li(x) − π(x)", color: 1, values: xs.map((x) => Li(x) - pi(x)) },
        { name: "x/ln x − π(x)", color: 2, values: xs.map((x) => xOverLog(x) - pi(x)), dashed: true },
      ];
      const all = series.flatMap((s) => s.values);
      y0 = Math.min(0, ...all);
      y1 = Math.max(0, ...all);
      const pad = (y1 - y0) * 0.08 || 1;
      y0 -= pad;
      y1 += pad;
    }
    g = {
      w, h, pw, ph, xs, series, y0, y1,
      X: (x) => M.left + ((x - 0) / xMax) * pw,
      Y: (y) => M.top + ph - ((y - y0) / (y1 - y0)) * ph,
      invX: (px) => ((px - M.left) / pw) * xMax,
    };
  }

  function draw() {
    if (!chart.width) return;
    layout();
    const { ctx } = chart;
    const t = tokens();
    const { w, h, pw, ph, X, Y, y0, y1 } = g;
    ctx.clearRect(0, 0, w, h);
    ctx.font = t.font;
    ctx.lineCap = "butt";

    // grid + axes (recessive)
    ctx.strokeStyle = t.border;
    ctx.fillStyle = t.muted;
    ctx.lineWidth = 1;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of niceTicks(y0, y1, 5)) {
      const y = Math.round(Y(v)) + 0.5;
      ctx.globalAlpha = v === 0 ? 1 : 0.6;
      line(ctx, M.left, y, M.left + pw, y);
      ctx.globalAlpha = 1;
      ctx.fillText(compact(v), M.left - 8, y);
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const v of niceTicks(0, xMax, Math.max(2, Math.floor(pw / 80)))) {
      const x = Math.round(X(v)) + 0.5;
      line(ctx, x, M.top + ph, x, M.top + ph + 4);
      ctx.fillText(compact(v), x, M.top + ph + 8);
    }

    // series
    ctx.save();
    ctx.beginPath();
    ctx.rect(M.left, M.top - 2, pw + 2, ph + 4);
    ctx.clip();
    for (const s of g.series) {
      ctx.strokeStyle = t.series[s.color];
      ctx.lineWidth = 2;
      ctx.setLineDash(s.dashed ? [6, 4] : []);
      ctx.beginPath();
      if (s.step && view === "counts") drawStaircase(ctx);
      else s.values.forEach((v, i) => (i ? ctx.lineTo(X(g.xs[i]), Y(v)) : ctx.moveTo(X(g.xs[i]), Y(v))));
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // crosshair at the hovered or looked-up x
    const mark = hoverX ?? lookup;
    if (mark <= xMax) {
      const x = Math.round(X(mark)) + 0.5;
      ctx.strokeStyle = t.muted;
      ctx.lineWidth = 1;
      ctx.setLineDash(hoverX === null ? [2, 3] : []);
      line(ctx, x, M.top, x, M.top + ph);
      ctx.setLineDash([]);
    }
    ctx.restore();

    // direct labels at the right end (text in text colour, keyed by a short stroke)
    const ends = g.series.map((s) => Y(s.values.at(-1)));
    const placed = spreadLabels(ends, 16, M.top + 6, M.top + ph - 6);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    g.series.forEach((s, i) => {
      const x = M.left + pw + 8;
      ctx.strokeStyle = t.series[s.color];
      ctx.lineWidth = 2;
      ctx.setLineDash(s.dashed ? [4, 3] : []);
      line(ctx, x, placed[i], x + 12, placed[i]);
      ctx.setLineDash([]);
      ctx.fillStyle = t.text;
      ctx.fillText(s.name, x + 16, placed[i]);
    });

    renderLegend();
    renderReadout();
    chart.canvas.setAttribute(
      "aria-label",
      view === "counts"
        ? `Chart of π(x), Li(x) and x/ln x for x from 0 to ${full(xMax)}. At x = ${full(xMax)}: π(x) = ${full(pi(xMax))}, ` +
          `Li(x) ≈ ${full(Li(xMax), 1)}, x/ln x ≈ ${full(xOverLog(xMax), 1)}.`
        : `Chart of the errors Li(x) − π(x) and x/ln x − π(x) for x up to ${full(xMax)}. At x = ${full(xMax)}: ` +
          `Li(x) − π(x) ≈ ${full(Li(xMax) - pi(xMax), 1)}, x/ln x − π(x) ≈ ${full(xOverLog(xMax) - pi(xMax), 1)}.`,
    );
  }

  /** Exact steps when there are few primes in view; one step per pixel column otherwise. */
  function drawStaircase(ctx) {
    const { X, Y } = g;
    const count = pi(xMax);
    if (count <= g.pw / 3) {
      ctx.moveTo(X(0), Y(0));
      for (let k = 0; k < count; k++) {
        ctx.lineTo(X(primes[k]), Y(k));
        ctx.lineTo(X(primes[k]), Y(k + 1));
      }
      ctx.lineTo(X(xMax), Y(count));
    } else {
      const vals = g.series[0].values;
      ctx.moveTo(X(0), Y(0));
      g.xs.forEach((x, i) => {
        ctx.lineTo(X(x), Y(i ? vals[i - 1] : 0));
        ctx.lineTo(X(x), Y(vals[i]));
      });
    }
  }

  function renderLegend() {
    const t = tokens();
    legend.replaceChildren(
      ...g.series.map((s) => {
        const item = document.createElement("span");
        const key = document.createElement("span");
        key.className = `key${s.dashed ? " dashed" : ""}`;
        key.style.borderTopColor = t.series[s.color];
        item.append(key, document.createTextNode(s.name));
        return item;
      }),
    );
    if (view === "differences") {
      const zero = document.createElement("span");
      zero.textContent = "0 line = exactly right";
      legend.append(zero);
    }
  }

  function renderReadout() {
    const x = Math.max(2, Math.round(hoverX ?? lookup));
    const p = pi(x);
    const L = Li(x);
    const q = xOverLog(x);
    readout.textContent =
      view === "counts"
        ? `x = ${full(x)}:  π(x) = ${full(p)}  ·  Li(x) ≈ ${full(L, 1)}  ·  x/ln x ≈ ${full(q, 1)}`
        : `x = ${full(x)}:  π(x) = ${full(p)}  ·  Li(x) − π(x) ≈ ${signed(L - p)}  ·  x/ln x − π(x) ≈ ${signed(q - p)}`;
  }

  // ---- controls
  function setXMax(v, fromSlider = false) {
    xMax = clamp(Math.round(v), X_MIN, X_LIMIT);
    ensurePrimes(Math.max(xMax, lookup));
    if (!fromSlider) range.value = String(Math.log10(xMax));
    rangeOut.value = full(xMax);
    draw();
  }
  function setView(v) {
    view = v;
    countsBtn.setAttribute("aria-pressed", String(v === "counts"));
    diffBtn.setAttribute("aria-pressed", String(v === "differences"));
    draw();
  }
  range.addEventListener("input", () => setXMax(10 ** Number(range.value), true));
  lookupInput.addEventListener("change", () => {
    const v = Number(lookupInput.value);
    if (!Number.isFinite(v)) return;
    lookup = clamp(Math.round(v), 2, X_LIMIT);
    lookupInput.value = String(lookup);
    ensurePrimes(lookup);
    if (lookup > xMax) setXMax(Math.min(X_LIMIT, lookup * 1.25));
    else draw();
  });
  countsBtn.addEventListener("click", () => setView("counts"));
  diffBtn.addEventListener("click", () => setView("differences"));
  chart.canvas.addEventListener("pointermove", (e) => {
    if (!g) return;
    const r = chart.canvas.getBoundingClientRect();
    const x = g.invX(e.clientX - r.left);
    hoverX = x >= 2 && x <= xMax ? x : null;
    draw();
  });
  chart.canvas.addEventListener("pointerleave", () => {
    hoverX = null;
    draw();
  });
  const stopTheme = onThemeChange(() => draw());

  lookupInput.value = String(lookup);
  ensurePrimes(Math.max(xMax, lookup));
  range.value = String(Math.log10(xMax));
  rangeOut.value = full(xMax);
  setView(view);

  return {
    destroy() {
      stopTheme();
      chart.destroy();
      container.replaceChildren();
    },
  };
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const signed = (v) => `${v >= 0 ? "+" : "−"}${full(Math.abs(v), 1)}`;
const line = (ctx, x1, y1, x2, y2) => {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
};
function labelWrap(text, ...els) {
  const l = document.createElement("label");
  l.append(document.createTextNode(text), ...els);
  return l;
}
function toggle(text) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  return b;
}
