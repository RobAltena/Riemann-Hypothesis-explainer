// Primes rebuilt from zeros: Chebyshev's ψ(x) (each prime power p^k ≤ x counts ln p) next to
// von Mangoldt's explicit formula truncated to the first N pairs of non-trivial zeros.
// Illustrates: with N = 0 the formula is a smooth curve; each pair of zeros adds a wave, and as N grows
// the waves add up to a staircase with its jumps at the prime powers 2, 3, 4, 5, 7, 8, 9, 11, …
//
// options: { xMax: 50, n: 10, x: 20.5 }   (n = number of zero pairs, 0 … 1000; x = where the readout looks)
//
// The formula and its coefficients are in js/math/explicit.js (tested in tests/explicit-formula.test.mjs).

import { psiSmooth, pairCoefficients, psiFromZeros } from "../js/math/explicit.js";
import { chebyshevPsi, vonMangoldt } from "../js/math/primes.js";
import { responsiveCanvas, onThemeChange, tokens, niceTicks, full } from "./lib/chart.js";
import { loadZeros } from "./lib/zeros-data.js";

const LADDER = [0, 1, 2, 3, 5, 10, 20, 50, 100, 200, 500, 1000];
const X_MAXES = [20, 50, 100];
const X_MIN = 1.05;
const MAX_SAMPLES = 8000;

export function mount(container, options = {}) {
  let xMax = X_MAXES.includes(options.xMax) ? options.xMax : 50;
  let nIdx = nearestRung(Number(options.n ?? 10));
  let lookX = Math.min(xMax, Math.max(1.5, Number(options.x) || 20.5));
  let showTrue = true;
  let coeffs = null, loadError = null, destroyed = false;
  let xs = [], ys = [], hoverX = null;

  // ---- DOM
  const controls = document.createElement("div");
  controls.className = "viz-controls";
  const range = Object.assign(document.createElement("input"), { type: "range", min: "0", max: String(LADDER.length - 1), step: "1" });
  range.setAttribute("aria-label", "Number of pairs of zeros used");
  const out = document.createElement("output");
  const nLabel = document.createElement("label");
  nLabel.append("zeros used N =", range, out);
  controls.append(nLabel);
  const row2 = document.createElement("div");
  row2.className = "viz-controls";
  const xButtons = X_MAXES.map((v) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = `x up to ${v}`;
    b.addEventListener("click", () => { xMax = v; lookX = Math.min(lookX, v); xInput.value = String(lookX); schedule(); });
    return b;
  });
  const xInput = Object.assign(document.createElement("input"), { type: "number", min: "1.5", step: "any" });
  const xLabel = document.createElement("label");
  xLabel.append("look at x =", xInput);
  const trueBox = Object.assign(document.createElement("input"), { type: "checkbox", checked: true });
  const trueLabel = document.createElement("label");
  trueLabel.append(trueBox, "show the true ψ(x)");
  row2.append(...xButtons, xLabel, trueLabel);
  const legend = document.createElement("div");
  legend.className = "viz-legend";
  const readout = document.createElement("p");
  readout.className = "viz-readout";
  readout.setAttribute("aria-live", "polite");
  container.append(controls, row2);
  const chart = responsiveCanvas(container, { height: 320, onResize: () => schedule() });
  container.append(legend, readout);

  const N = () => LADDER[nIdx];

  // ---- computation: sampled evenly in ln x, densely enough to resolve the fastest wave
  function compute() {
    if (!coeffs) return;
    const n = N();
    const span = Math.log(xMax / X_MIN);
    const fastest = n ? coeffs[n - 1].g : 0;
    const count = Math.min(MAX_SAMPLES, Math.max(2 * (chart.width || 400), Math.ceil(0.8 * fastest * span)));
    xs = new Float64Array(count + 1);
    ys = new Float64Array(count + 1);
    for (let i = 0; i <= count; i++) {
      const x = X_MIN * Math.exp((span * i) / count);
      xs[i] = x;
      ys[i] = psiFromZeros(x, coeffs, n);
    }
  }

  let geo = null;
  function draw() {
    if (!chart.width) return;
    const { ctx, width: W, height: H } = chart;
    const tk = tokens();
    const pad = { l: 40, r: 12, t: 12, b: 26 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const yMin = -2, yMax = xMax * 1.08;
    const toX = (x) => pad.l + ((x - 1) / (xMax - 1)) * pw;
    const toY = (y) => pad.t + ((yMax - y) / (yMax - yMin)) * ph;
    geo = { pad, pw, toX };
    ctx.clearRect(0, 0, W, H);
    ctx.font = tk.font;
    ctx.lineWidth = 1;
    ctx.fillStyle = tk.muted;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of niceTicks(0, yMax, 5)) {
      ctx.strokeStyle = tk.border;
      ctx.beginPath(); ctx.moveTo(pad.l, toY(v)); ctx.lineTo(pad.l + pw, toY(v)); ctx.stroke();
      ctx.fillText(String(v), pad.l - 5, toY(v));
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const v of niceTicks(1, xMax, Math.max(4, Math.round(pw / 60)))) {
      if (v < 1) continue;
      ctx.strokeStyle = tk.border;
      ctx.beginPath(); ctx.moveTo(toX(v), pad.t); ctx.lineTo(toX(v), pad.t + ph); ctx.stroke();
      ctx.fillText(String(v), toX(v), pad.t + ph + 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText("x →", pad.l + pw, pad.t + ph - 2);

    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.l, pad.t, pw, ph);
    ctx.clip();
    // the true ψ(x): a staircase with a jump of ln p at each prime power p^k
    if (showTrue) {
      ctx.strokeStyle = tk.series[1];
      ctx.lineWidth = 4; // wide, underneath, so it still shows where the formula lies on top of it
      ctx.beginPath();
      let y = 0;
      ctx.moveTo(toX(1), toY(0));
      for (let k = 2; k <= xMax; k++) {
        const jump = vonMangoldt(k);
        if (!jump) continue;
        ctx.lineTo(toX(k), toY(y));
        y += jump;
        ctx.lineTo(toX(k), toY(y));
      }
      ctx.lineTo(toX(xMax), toY(y));
      ctx.stroke();
    }
    // the formula
    if (xs.length) {
      ctx.strokeStyle = tk.series[0];
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      for (let i = 0; i < xs.length; i++) {
        const X = toX(xs[i]), Y = toY(ys[i]);
        if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
      }
      ctx.stroke();
    }
    // where the readout looks
    const at = hoverX ?? lookX;
    ctx.strokeStyle = tk.text;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(toX(at), pad.t); ctx.lineTo(toX(at), pad.t + ph); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    legend.replaceChildren(item(1, "true ψ(x)"), item(0, N() ? `formula with ${N()} pair${N() === 1 ? "" : "s"} of zeros` : "formula with no zeros: smooth part only"));
    renderReadout(at);
    chart.canvas.setAttribute("aria-label", `Chebyshev's ψ(x) for x from 1 to ${xMax}, and the explicit formula using ${N()} pairs of zeros. ${readout.textContent}`);
  }

  function item(i, text) {
    const s = document.createElement("span");
    const k = document.createElement("span");
    k.className = "key";
    k.style.borderTopColor = `var(--series-${i + 1})`;
    s.append(k, text);
    return s;
  }

  function renderReadout(x) {
    if (loadError) { readout.textContent = `The table of zeros could not be loaded (${loadError}).`; return; }
    if (!coeffs) { readout.textContent = "Loading the table of zeros…"; return; }
    const n = N();
    const f = psiFromZeros(x, coeffs, n);
    const truth = chebyshevPsi(x);
    const xs_ = Number(x.toFixed(2));
    const pp = [];
    for (let k = 2; k <= x && pp.length < 40; k++) if (vonMangoldt(k)) pp.push(k);
    const head = n
      ? `N = ${n}: at x = ${xs_} the formula gives ${f.toFixed(3)}`
      : `N = 0: with no zeros the formula is just the smooth part x − ln 2π − ½ ln(1 − 1/x²), which at x = ${xs_} is ${psiSmooth(x).toFixed(3)}`;
    readout.textContent = `${head}; the true ψ(x) = ${truth.toFixed(3)}, from the prime powers ${pp.length ? pp.join(", ") : "(none yet)"}${pp.length === 40 ? ", …" : ""}.`;
  }

  // ---- controls
  let frame = 0;
  function schedule() {
    out.value = full(N());
    xButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(X_MAXES[i] === xMax)));
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = 0;
      compute();
      draw();
    });
  }
  range.addEventListener("input", () => { nIdx = Number(range.value); schedule(); });
  xInput.addEventListener("change", () => {
    const v = Number(xInput.value);
    if (!Number.isFinite(v)) return;
    lookX = Math.min(xMax, Math.max(1.5, v));
    xInput.value = String(lookX);
    draw();
  });
  trueBox.addEventListener("change", () => { showTrue = trueBox.checked; draw(); });
  chart.canvas.addEventListener("pointermove", (e) => {
    if (!geo) return;
    const px = e.clientX - chart.canvas.getBoundingClientRect().left;
    const x = 1 + ((px - geo.pad.l) / geo.pw) * (xMax - 1);
    hoverX = x >= 1.5 && x <= xMax ? x : null;
    draw();
  });
  chart.canvas.addEventListener("pointerleave", () => { hoverX = null; draw(); });
  const stopTheme = onThemeChange(() => draw());

  range.value = String(nIdx);
  xInput.value = String(lookX);
  schedule();
  draw();
  loadZeros().then(
    (d) => { if (!destroyed) { coeffs = pairCoefficients(d.zeros.slice(0, LADDER.at(-1))); schedule(); } },
    (e) => { if (!destroyed) { loadError = e.message; draw(); } },
  );

  return {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
      stopTheme();
      chart.destroy();
      container.replaceChildren();
    },
  };
}

function nearestRung(n) {
  let best = 0;
  LADDER.forEach((v, i) => { if (Math.abs(v - n) < Math.abs(LADDER[best] - n)) best = i; });
  return best;
}
