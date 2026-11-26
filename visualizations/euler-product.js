// Euler's identity Σ 1/n^s = Π 1/(1 − p^(−s)), watched converging: the partial sum over n ≤ N and
// the partial product over primes p ≤ N, against N on a log axis, both heading to ζ(s).
// Illustrates: a sum over all whole numbers and a product over the primes alone are the same thing.
// (The product over p ≤ N covers every n built only from those primes, including many n > N, so
// it always sits above the partial sum.)
//
// options: { s: 2, nMax: 1e6 }

import { c } from "../js/math/complex.js";
import { zeta } from "../js/math/zeta.js";
import { primesUpTo } from "../js/math/primes.js";
import { responsiveCanvas, onThemeChange, full } from "./lib/chart.js";
import { drawLogXChart, logSamples } from "./lib/logx-chart.js";

const S_MIN = 1.05;
const S_MAX = 4;

export function mount(container, options = {}) {
  const nMax = Math.min(1e7, Math.max(100, Math.round(options.nMax ?? 1e6)));
  let s = clamp(options.s ?? 2);
  let lookN = Math.min(nMax, Math.round(options.n ?? 1000));
  let hoverN = null;
  const samples = logSamples(nMax);
  const primes = primesUpTo(nMax);
  let sums = [], prods = [], primeCounts = [];

  // ---- DOM
  const controls = document.createElement("div");
  controls.className = "viz-controls";
  const range = Object.assign(document.createElement("input"), { type: "range", min: String(S_MIN), max: String(S_MAX), step: "0.01" });
  range.setAttribute("aria-label", "Exponent s");
  const out = document.createElement("output");
  const sLabel = document.createElement("label");
  sLabel.append("s =", range, out);
  const nInput = Object.assign(document.createElement("input"), { type: "number", min: "1", max: String(nMax), step: "1" });
  const nLabel = document.createElement("label");
  nLabel.append("Up to N =", nInput);
  controls.append(sLabel, nLabel);

  const legend = document.createElement("div");
  legend.className = "viz-legend";
  const readout = document.createElement("p");
  readout.className = "viz-readout";
  readout.setAttribute("aria-live", "polite");
  container.append(controls);
  const chart = responsiveCanvas(container, { height: 300, onResize: () => draw() });
  container.append(legend, readout);

  // ---- computation
  function compute() {
    sums = new Array(samples.length);
    prods = new Array(samples.length);
    primeCounts = new Array(samples.length);
    let sum = 0, prod = 1, k = 0, pi = 0;
    for (let n = 1; n <= nMax; n++) {
      sum += n ** -s;
      if (primes[pi] === n) {
        prod /= 1 - n ** -s;
        pi++;
      }
      if (n === samples[k]) {
        sums[k] = sum;
        prods[k] = prod;
        primeCounts[k] = pi;
        k++;
      }
    }
  }
  /** Exact values at any N (not just sample points): used for the readout. */
  function exactAt(N) {
    let sum = 0, prod = 1, count = 0;
    for (let n = N; n >= 1; n--) sum += n ** -s;
    for (const p of primes) {
      if (p > N) break;
      prod /= 1 - p ** -s;
      count++;
    }
    return { sum, prod, count };
  }

  let geo = null;
  function draw() {
    if (!chart.width || !sums.length) return;
    const L = zeta(c(s)).re;
    const series = [
      { name: "sum", legend: "sum of 1/nˢ over n ≤ N", color: 0, xs: samples, ys: sums },
      { name: "product", legend: "product of 1/(1 − p⁻ˢ) over primes p ≤ N", color: 1, xs: samples, ys: prods },
    ];
    // Sums and products both start at 1, so the axis starts there too.
    const yMax = 1 + (Math.max(L, prods.at(-1)) - 1) * 1.08;
    geo = drawLogXChart(chart, { nMax, yMin: 1, yMax, series, refs: [{ name: `ζ(${fmtS(s)})`, y: L }], markerN: hoverN ?? lookN });
    legend.replaceChildren(...series.map((se) => legendItem(se)), mutedItem(`ζ(${fmtS(s)}) = ${L.toFixed(6)}`));
    const N = hoverN ?? lookN;
    const { sum, prod, count } = exactAt(N);
    readout.textContent =
      `s = ${fmtS(s)}, N = ${full(N)}: sum of the first ${full(N)} terms = ${sum.toFixed(6)}  ·  ` +
      `product over the ${full(count)} prime${count === 1 ? "" : "s"} ≤ ${full(N)} = ${prod.toFixed(6)}  ·  ` +
      `ζ(${fmtS(s)}) = ${L.toFixed(6)}${s === 2 ? " = π²/6" : ""}`;
    chart.canvas.setAttribute("aria-label", `Partial sums and partial Euler products for s = ${fmtS(s)}. ${readout.textContent}`);
  }

  function legendItem(se) {
    const item = document.createElement("span");
    const key = document.createElement("span");
    key.className = "key";
    key.style.borderTopColor = `var(--series-${se.color + 1})`;
    item.append(key, document.createTextNode(se.legend));
    return item;
  }
  function mutedItem(text) {
    const item = document.createElement("span");
    const key = document.createElement("span");
    key.className = "key dashed";
    key.style.borderTopColor = "var(--muted)";
    item.append(key, document.createTextNode(text));
    return item;
  }

  // ---- controls
  let frame = 0;
  function setS(v, fromSlider = false) {
    s = clamp(v);
    if (!fromSlider) range.value = String(s);
    out.value = fmtS(s);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = 0;
      compute();
      draw();
    });
  }
  range.addEventListener("input", () => setS(Number(range.value), true));
  nInput.addEventListener("change", () => {
    const v = Math.round(Number(nInput.value));
    if (!Number.isFinite(v)) return;
    lookN = Math.min(nMax, Math.max(1, v));
    nInput.value = String(lookN);
    draw();
  });
  chart.canvas.addEventListener("pointermove", (e) => {
    if (!geo) return;
    const x = e.clientX - chart.canvas.getBoundingClientRect().left;
    hoverN = x >= geo.plotLeft && x <= geo.plotRight ? Math.max(1, Math.min(nMax, Math.round(geo.invX(x)))) : null;
    draw();
  });
  chart.canvas.addEventListener("pointerleave", () => {
    hoverN = null;
    draw();
  });
  const stopTheme = onThemeChange(() => draw());

  range.value = String(s);
  out.value = fmtS(s);
  nInput.value = String(lookN);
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

const clamp = (v) => Math.min(S_MAX, Math.max(S_MIN, Math.round(Number(v) * 100) / 100));
const fmtS = (v) => String(Number(v.toFixed(2)));
