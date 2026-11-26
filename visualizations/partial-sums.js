// Partial sums S_N(s) = 1 + 1/2^s + … + 1/N^s for real s, N up to a million (log axis).
// Illustrates: for s > 1 the sums settle on a limit, ζ(s) (π²/6 at s = 2); at s = 1 (the harmonic
// series) they grow forever, like ln N + γ; for s < 1 they grow even faster.
//
// options: { s: 2, nMax: 1e6 }

import { c } from "../js/math/complex.js";
import { zeta } from "../js/math/zeta.js";
import { responsiveCanvas, onThemeChange, full } from "./lib/chart.js";
import { drawLogXChart, logSamples } from "./lib/logx-chart.js";

const S_MIN = 0.5;
const S_MAX = 4;
const GAMMA = 0.5772156649015329;

export function mount(container, options = {}) {
  const nMax = Math.min(1e7, Math.max(100, Math.round(options.nMax ?? 1e6)));
  let s = clamp(options.s ?? 2);
  let hoverN = null;
  const samples = logSamples(nMax);
  let sums = [];

  // ---- DOM
  const controls = document.createElement("div");
  controls.className = "viz-controls";
  const range = Object.assign(document.createElement("input"), { type: "range", min: String(S_MIN), max: String(S_MAX), step: "0.01" });
  range.setAttribute("aria-label", "Exponent s");
  const out = document.createElement("output");
  const label = document.createElement("label");
  label.append("s =", range, out);
  const presets = [1, 1.1, 2, 3].map((v) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = `s = ${v}`;
    b.addEventListener("click", () => setS(v));
    return b;
  });
  controls.append(label, ...presets);
  const readout = document.createElement("p");
  readout.className = "viz-readout";
  readout.setAttribute("aria-live", "polite");
  container.append(controls);
  const chart = responsiveCanvas(container, { height: 300, onResize: () => draw() });
  container.append(readout);

  // ---- computation: one pass over n = 1 … nMax, recording the running sum at the sample points
  function compute() {
    sums = new Array(samples.length);
    let total = 0;
    let k = 0;
    for (let n = 1; n <= nMax; n++) {
      total += n ** -s;
      if (n === samples[k]) sums[k++] = total;
    }
  }
  const sumAt = (n) => {
    let i = 0;
    while (i < samples.length - 1 && samples[i + 1] <= n) i++;
    return [samples[i], sums[i]];
  };
  const limit = () => (s > 1 ? zeta(c(s)).re : null);
  const isHarmonic = () => Math.abs(s - 1) < 1e-9;

  let geo = null;
  function draw() {
    if (!chart.width || !sums.length) return;
    const L = limit();
    const series = [{ name: "sum", color: 0, xs: samples, ys: sums }];
    const refs = [];
    if (L !== null) refs.push({ name: `ζ(${fmtS(s)})`, y: L });
    if (isHarmonic()) series.push({ name: "ln N + γ", color: 2, dashed: true, xs: samples, ys: samples.map((n) => Math.log(n) + GAMMA) });
    // Every partial sum starts at 1 (the first term), so the axis starts there too.
    const yMax = 1 + (Math.max(sums.at(-1), L ?? 0) - 1) * 1.08;
    geo = drawLogXChart(chart, { nMax, yMin: 1, yMax, series, refs, markerN: hoverN });
    renderReadout(L);
    chart.canvas.setAttribute("aria-label", `Partial sums of 1/n^${fmtS(s)} for N from 1 to ${full(nMax)}. ${readout.textContent}`);
  }

  function renderReadout(L) {
    const [n, v] = hoverN ? sumAt(hoverN) : [nMax, sums.at(-1)];
    const head = `s = ${fmtS(s)}: after ${full(n)} term${n === 1 ? "" : "s"} the sum is ${v.toFixed(digits(v))}`;
    if (L !== null) {
      readout.textContent = `${head}. The limit is ζ(${fmtS(s)}) = ${L.toFixed(digits(L))}${s === 2 ? " = π²/6" : ""}, still ${(L - v).toFixed(digits(L))} away.`;
    } else if (isHarmonic()) {
      readout.textContent = `${head} and still growing, like ln N + γ = ${(Math.log(n) + GAMMA).toFixed(4)}. There is no limit.`;
    } else {
      readout.textContent = `${head} and still growing, faster than at s = 1. There is no limit.`;
    }
  }

  // ---- controls (slider redraws at most once per frame; compute is ~10 ms for a million terms)
  let frame = 0;
  function setS(v, fromSlider = false) {
    s = clamp(v);
    if (!fromSlider) range.value = String(s);
    out.value = fmtS(s);
    presets.forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === `s = ${fmtS(s)}`)));
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = 0;
      compute();
      draw();
    });
  }
  range.addEventListener("input", () => setS(Number(range.value), true));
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
  presets.forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === `s = ${fmtS(s)}`)));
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
const digits = (v) => (Math.abs(v) < 10 ? 7 : 4);
