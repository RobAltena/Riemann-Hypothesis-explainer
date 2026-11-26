// The Mertens function M(x) = μ(1) + μ(2) + … + μ(x) as a walk: one step up for each squarefree n with
// an even number of prime factors, one step down for an odd number, no step when n has a repeated prime
// factor. Plotted against the curves ±√x.
// Illustrates: M(x) wanders like a coin-flip walk of the same length, and stays far inside ±√x as far as
// we can compute. RH ⇔ M(x) grows no faster than x^(1/2+ε) for every ε > 0 (Littlewood). The stronger
// "Mertens conjecture" |M(x)| < √x is false (Odlyzko–te Riele 1985), though no counterexample is known.
//
// options: { xMax: 1000 | 100000 | 10000000, x: 1000, walk: false }
//   x = where the readout looks; walk = also draw the coin-flip comparison walk.
//
// Test hook: the canvas carries data-map='{"l","t","w","h","xmin","xmax","ymin","ymax"}'.

import { mobiusTable } from "../js/math/primes.js";
import { responsiveCanvas, onThemeChange, tokens, niceTicks, compact, full } from "./lib/chart.js";

const X_MAXES = [1000, 100000, 10000000];
const BUTTON_LABELS = ["x up to 1,000", "x up to 100,000", "x up to 10 million"];

// One table for the whole page session, grown to the largest range asked for.
let table = null; // { mu: Int8Array, M: Int32Array, walk: Int32Array }
function tables(n) {
  if (table && table.M.length > n) return table;
  const mu = mobiusTable(n);
  const M = new Int32Array(n + 1);
  const walk = new Int32Array(n + 1);
  const rand = mulberry32(1859);
  let m = 0, w = 0;
  for (let k = 1; k <= n; k++) {
    m += mu[k];
    if (mu[k]) w += rand() < 0.5 ? 1 : -1; // same steps as M (only at squarefree k), random direction
    M[k] = m;
    walk[k] = w;
  }
  table = { mu, M, walk };
  return table;
}

// Small seeded PRNG, so the comparison walk is the same on every visit.
function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mount(container, options = {}) {
  let xMax = X_MAXES.includes(options.xMax) ? options.xMax : 1000;
  let lookX = clampX(Number(options.x) || 1000);
  let showWalk = Boolean(options.walk);
  let hoverX = null, geo = null, cols = null;

  // ---- DOM
  const controls = document.createElement("div");
  controls.className = "viz-controls";
  const xButtons = X_MAXES.map((v, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = BUTTON_LABELS[i];
    b.addEventListener("click", () => { xMax = v; lookX = clampX(lookX); xInput.value = String(lookX); schedule(); });
    return b;
  });
  controls.append(...xButtons);
  const row2 = document.createElement("div");
  row2.className = "viz-controls";
  const xInput = Object.assign(document.createElement("input"), { type: "number", min: "1", step: "1" });
  const xLabel = document.createElement("label");
  xLabel.append("look at x =", xInput);
  const walkBox = Object.assign(document.createElement("input"), { type: "checkbox", checked: showWalk });
  const walkLabel = document.createElement("label");
  walkLabel.append(walkBox, "compare with a coin-flip walk");
  row2.append(xLabel, walkLabel);
  const legend = document.createElement("div");
  legend.className = "viz-legend";
  const readout = document.createElement("p");
  readout.className = "viz-readout";
  readout.setAttribute("aria-live", "polite");
  container.append(controls, row2);
  const chart = responsiveCanvas(container, { height: 320, onResize: () => schedule() });
  container.append(legend, readout);

  function clampX(x) {
    return Math.min(xMax, Math.max(1, Math.round(x)));
  }

  // ---- per-pixel-column extremes, so the whole walk shows however many steps share a column
  const pad = { l: 52, r: 14, t: 12, b: 26 };
  function compute() {
    const { M, walk } = tables(xMax);
    const pw = Math.max(40, chart.width - pad.l - pad.r);
    const n = Math.max(1, Math.floor(pw));
    const lo = new Int32Array(n), hi = new Int32Array(n), wlo = new Int32Array(n), whi = new Int32Array(n);
    let col = 0, start = 1;
    for (; col < n; col++) {
      const end = Math.max(start, Math.round(1 + ((col + 1) / n) * (xMax - 1)));
      let a = M[start], b = M[start], c = walk[start], d = walk[start];
      for (let k = start; k <= end; k++) {
        const v = M[k], u = walk[k];
        if (v < a) a = v; else if (v > b) b = v;
        if (u < c) c = u; else if (u > d) d = u;
      }
      lo[col] = a; hi[col] = b; wlo[col] = c; whi[col] = d;
      start = Math.min(xMax, end + 1);
    }
    let biggest = 0;
    for (let k = 1; k <= xMax; k++) biggest = Math.max(biggest, Math.abs(M[k]), showWalk ? Math.abs(walk[k]) : 0);
    let worst = 0, worstAt = 2;
    for (let k = 2; k <= xMax; k++) {
      const r = Math.abs(M[k]) / Math.sqrt(k);
      if (r > worst) { worst = r; worstAt = k; }
    }
    cols = { n, lo, hi, wlo, whi, biggest, worst, worstAt };
  }

  function draw() {
    if (!chart.width || !cols) return;
    const { ctx, width: W, height: H } = chart;
    const tk = tokens();
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const yMax = Math.max(Math.sqrt(xMax), cols.biggest) * 1.12;
    const toX = (x) => pad.l + ((x - 1) / (xMax - 1)) * pw;
    const toY = (y) => pad.t + ((yMax - y) / (2 * yMax)) * ph;
    geo = { pw };
    chart.canvas.dataset.map = JSON.stringify({ l: pad.l, t: pad.t, w: pw, h: ph, xmin: 1, xmax: xMax, ymin: -yMax, ymax: yMax });
    ctx.clearRect(0, 0, W, H);
    ctx.font = tk.font;
    ctx.lineWidth = 1;

    // grid
    ctx.fillStyle = tk.muted;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of niceTicks(-yMax, yMax, 6)) {
      ctx.strokeStyle = tk.border;
      ctx.globalAlpha = v === 0 ? 1 : 0.6;
      line(ctx, pad.l, Math.round(toY(v)) + 0.5, pad.l + pw, Math.round(toY(v)) + 0.5);
      ctx.globalAlpha = 1;
      ctx.fillText(compact(v), pad.l - 6, toY(v));
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const v of niceTicks(0, xMax, Math.max(3, Math.round(pw / 90)))) {
      if (v < 1) continue;
      ctx.fillText(compact(v), toX(v), pad.t + ph + 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText("x →", pad.l + pw, pad.t + ph - 2);

    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.l, pad.t, pw, ph);
    ctx.clip();
    // the envelope ±√x
    ctx.strokeStyle = tk.series[1];
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    for (const sign of [1, -1]) {
      ctx.beginPath();
      for (let i = 0; i <= 300; i++) {
        const x = 1 + (xMax - 1) * (i / 300) ** 2; // denser near 0, where √x bends
        const X = toX(x), Y = toY(sign * Math.sqrt(x));
        if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // the walks, one vertical stroke per pixel column from its lowest to its highest value
    const strokeCols = (lo, hi, color, width) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let c = 0; c < cols.n; c++) {
        const X = pad.l + ((c + 0.5) / cols.n) * pw;
        const a = toY(lo[c]), b = toY(hi[c]);
        if (c) ctx.lineTo(X, a); else ctx.moveTo(X, a);
        ctx.lineTo(X, b);
      }
      ctx.stroke();
    };
    if (showWalk) strokeCols(cols.wlo, cols.whi, tk.series[2], 1.25);
    strokeCols(cols.lo, cols.hi, tk.series[0], 1.5);
    // where the readout looks
    const at = hoverX ?? lookX;
    ctx.strokeStyle = tk.text;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    line(ctx, toX(at), pad.t, toX(at), pad.t + ph);
    ctx.setLineDash([]);
    ctx.restore();

    legend.replaceChildren(item(0, "M(x)", false), item(1, "±√x", true), ...(showWalk ? [item(2, "coin-flip walk with the same steps", false)] : []));
    renderReadout(at);
    chart.canvas.setAttribute("aria-label", `The Mertens function M(x) for x from 1 to ${full(xMax)}, drawn between the curves ±√x. ${readout.textContent}`);
  }

  function item(i, text, dashed) {
    const s = document.createElement("span");
    const k = document.createElement("span");
    k.className = dashed ? "key dashed" : "key";
    k.style.borderTopColor = `var(--series-${i + 1})`;
    s.append(k, text);
    return s;
  }

  function renderReadout(x) {
    const { mu, M, walk } = tables(xMax);
    const ratio = M[x] / Math.sqrt(x);
    let plus = 0, minus = 0;
    for (let k = 1; k <= x; k++) if (mu[k] > 0) plus++; else if (mu[k] < 0) minus++;
    const { worst, worstAt } = cols;
    const signed = (v) => (v < 0 ? `−${full(-v)}` : full(v));
    readout.textContent =
      `M(${full(x)}) = ${signed(M[x])}: up to ${full(x)} there are ${full(plus)} steps up (μ = +1) and ${full(minus)} steps down (μ = −1), ` +
      `and √${full(x)} ≈ ${full(Math.sqrt(x), 1)}, so M(x)/√x = ${ratio.toFixed(3).replace("-", "−")}. ` +
      (showWalk ? `The coin-flip walk is at ${signed(walk[x])}. ` : "") +
      `Largest |M(x)|/√x for 2 ≤ x ≤ ${full(xMax)}: ${worst.toFixed(3)}, at x = ${full(worstAt)}.`;
  }

  // ---- controls
  let frame = 0;
  function syncControls() {
    xButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(X_MAXES[i] === xMax)));
    xInput.max = String(xMax);
  }
  function schedule() {
    syncControls();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = 0;
      compute();
      draw();
    });
  }
  xInput.addEventListener("change", () => {
    const v = Number(xInput.value);
    if (!Number.isFinite(v)) return;
    lookX = clampX(v);
    xInput.value = String(lookX);
    draw();
  });
  walkBox.addEventListener("change", () => { showWalk = walkBox.checked; compute(); draw(); });
  chart.canvas.addEventListener("pointermove", (e) => {
    if (!geo) return;
    const px = e.clientX - chart.canvas.getBoundingClientRect().left;
    const x = Math.round(1 + ((px - pad.l) / geo.pw) * (xMax - 1));
    hoverX = x >= 1 && x <= xMax ? x : null;
    draw();
  });
  chart.canvas.addEventListener("pointerleave", () => { hoverX = null; draw(); });
  const stopTheme = onThemeChange(() => draw());

  xInput.value = String(lookX);
  syncControls();
  compute();
  draw();

  return {
    destroy() {
      cancelAnimationFrame(frame);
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
