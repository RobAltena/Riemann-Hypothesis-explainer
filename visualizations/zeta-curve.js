// The image of a vertical line: the values ζ(σ + it) for t from 0 up to T, traced as a curve in the
// plane of outputs. A zero of ζ on that vertical line is a moment where the curve passes through 0.
// Illustrates: at σ = ½ the curve keeps running through the origin (at t ≈ 14.13, 21.02, 25.01, …);
// move σ even slightly off ½ and it misses, which is what the Riemann Hypothesis says always happens.
//
// options: { sigma: 0.5, t: 20 }   (σ from 0 to 1; the curve is traced for 0 ≤ t ≤ T, T up to 50)

import { c, abs } from "../js/math/complex.js";
import { zeta } from "../js/math/zeta.js";
import { responsiveCanvas, onThemeChange, tokens, niceTicks } from "./lib/chart.js";

const T_MAX = 50;
const DT = 0.005;
const PRESETS = [0.5, 0.6, 0.4];
const HIT = 1e-6; // |ζ| below this at a local minimum counts as passing through 0

export function mount(container, options = {}) {
  let sigma = snap(options.sigma ?? 0.5);
  let T = Math.min(T_MAX, Math.max(0.5, Number(options.t) || 20));
  let pts = [], minima = [];

  // ---- DOM
  const presetRow = document.createElement("div");
  presetRow.className = "viz-controls";
  presetRow.append("Try:");
  const presets = PRESETS.map((v) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = `σ = ${v}`;
    b.addEventListener("click", () => setSigma(v));
    return b;
  });
  presetRow.append(...presets);
  const controls = document.createElement("div");
  controls.className = "viz-controls";
  const slider = (text, min, max, step) => {
    const input = Object.assign(document.createElement("input"), { type: "range", min: String(min), max: String(max), step: String(step) });
    input.setAttribute("aria-label", text);
    const out = document.createElement("output");
    const l = document.createElement("label");
    l.append(`${text} =`, input, out);
    return { input, out, l };
  };
  const sS = slider("σ", 0, 1, 0.01);
  const tS = slider("trace up to t", 0.5, T_MAX, 0.05);
  controls.append(sS.l, tS.l);
  const readout = document.createElement("p");
  readout.className = "viz-readout";
  readout.setAttribute("aria-live", "polite");
  container.append(presetRow, controls);
  const chart = responsiveCanvas(container, { height: 340, onResize: () => draw() });
  container.append(readout);

  // ---- computation: the whole curve for 0 ≤ t ≤ 50 at this σ, and every local minimum of |ζ|
  function compute() {
    const n = Math.round(T_MAX / DT);
    pts = new Array(n + 1);
    for (let i = 0; i <= n; i++) pts[i] = zeta(c(sigma, i * DT));
    minima = [];
    const size = (t) => abs(zeta(c(sigma, t)));
    for (let i = 1; i < n; i++) {
      const a = abs(pts[i - 1]), b = abs(pts[i]), d = abs(pts[i + 1]);
      if (b <= a && b <= d && b < 0.5) {
        const t = goldenMin(size, (i - 1) * DT, (i + 1) * DT);
        minima.push({ t, size: size(t) });
      }
    }
  }

  function draw() {
    if (!chart.width || !pts.length) return;
    const { ctx, width: W, height: H } = chart;
    const tk = tokens();
    const pad = { l: 40, r: 12, t: 12, b: 24 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    // Fit the whole 0 … 50 curve (so the view doesn't jump while T changes), equal scales, origin included.
    let xmin = 0, xmax = 0, ymin = 0, ymax = 0;
    for (const p of pts) {
      if (p.re < xmin) xmin = p.re;
      if (p.re > xmax) xmax = p.re;
      if (p.im < ymin) ymin = p.im;
      if (p.im > ymax) ymax = p.im;
    }
    const scale = Math.min(pw / ((xmax - xmin) * 1.08), ph / ((ymax - ymin) * 1.08));
    const cx = (xmin + xmax) / 2, cy = (ymin + ymax) / 2;
    const toX = (v) => pad.l + pw / 2 + (v - cx) * scale;
    const toY = (v) => pad.t + ph / 2 - (v - cy) * scale;
    const vis = { x0: cx - pw / 2 / scale, x1: cx + pw / 2 / scale, y0: cy - ph / 2 / scale, y1: cy + ph / 2 / scale };
    ctx.clearRect(0, 0, W, H);
    ctx.font = tk.font;
    ctx.lineWidth = 1;
    ctx.fillStyle = tk.muted;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const v of niceTicks(vis.x0, vis.x1, Math.max(3, Math.round(pw / 70)))) {
      ctx.strokeStyle = tk.border;
      ctx.beginPath(); ctx.moveTo(toX(v), pad.t); ctx.lineTo(toX(v), pad.t + ph); ctx.stroke();
      ctx.fillText(sgn(v), toX(v), pad.t + ph + 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of niceTicks(vis.y0, vis.y1, Math.max(3, Math.round(ph / 60)))) {
      ctx.strokeStyle = tk.border;
      ctx.beginPath(); ctx.moveTo(pad.l, toY(v)); ctx.lineTo(pad.l + pw, toY(v)); ctx.stroke();
      ctx.fillText(v === 0 ? "0" : `${sgn(v)}i`, pad.l - 5, toY(v));
    }
    ctx.strokeStyle = tk.muted;
    ctx.beginPath(); ctx.moveTo(pad.l, toY(0)); ctx.lineTo(pad.l + pw, toY(0)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(toX(0), pad.t); ctx.lineTo(toX(0), pad.t + ph); ctx.stroke();

    // the traced curve
    const last = Math.round(T / DT);
    ctx.strokeStyle = tk.series[0];
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    for (let i = 0; i <= last; i++) {
      const x = toX(pts[i].re), y = toY(pts[i].im);
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();
    // the origin: the target
    ctx.strokeStyle = tk.text;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(toX(0), toY(0), 6, 0, 2 * Math.PI);
    ctx.stroke();
    // start and current point
    ctx.fillStyle = tk.muted;
    ctx.beginPath();
    ctx.arc(toX(pts[0].re), toY(pts[0].im), 3.5, 0, 2 * Math.PI);
    ctx.fill();
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText("t = 0", toX(pts[0].re) + 6, toY(pts[0].im) - 3);
    const p = pts[last];
    ctx.fillStyle = tk.series[1];
    ctx.beginPath();
    ctx.arc(toX(p.re), toY(p.im), 5, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = tk.text;
    ctx.fillText(`t = ${T.toFixed(2)}`, toX(p.re) + 8, toY(p.im) - 4);

    renderReadout();
    chart.canvas.setAttribute("aria-label", `The curve traced by ζ(${fmt(sigma)} + it) for t from 0 to ${T.toFixed(2)}, with the origin circled. ${readout.textContent}`);
  }

  function renderReadout() {
    const seen = minima.filter((m) => m.t <= T);
    const hits = seen.filter((m) => m.size < HIT);
    const head = `σ = ${fmt(sigma)}, t from 0 to ${T.toFixed(2)}:`;
    if (hits.length) {
      const list = hits.slice(0, 5).map((m) => m.t.toFixed(4)).join(", ");
      readout.textContent = `${head} the curve passes through 0 at t ≈ ${list}${hits.length > 5 ? `, and ${hits.length - 5} more` : ""}. ` +
        `Each is a zero of ζ at ${fmt(sigma)} + it.`;
    } else if (seen.length) {
      const best = seen.reduce((a, b) => (b.size < a.size ? b : a));
      readout.textContent = `${head} the curve misses 0. Its closest approach is |ζ| = ${best.size.toFixed(4)}, at t ≈ ${best.t.toFixed(2)}, so there is no zero on this vertical line here.`;
    } else {
      readout.textContent = `${head} the curve doesn't come near 0 yet. Trace further up.`;
    }
  }

  // ---- controls
  let frame = 0;
  function setSigma(v, fromSlider = false) {
    sigma = snap(v);
    if (!fromSlider) sS.input.value = String(sigma);
    sS.out.value = fmt(sigma);
    presets.forEach((b, i) => b.setAttribute("aria-pressed", String(PRESETS[i] === sigma)));
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = 0;
      compute();
      draw();
    });
  }
  function setT(v) {
    T = Math.min(T_MAX, Math.max(0.5, Number(v)));
    tS.out.value = T.toFixed(2);
    draw();
  }
  sS.input.addEventListener("input", () => setSigma(Number(sS.input.value), true));
  tS.input.addEventListener("input", () => setT(tS.input.value));
  const stopTheme = onThemeChange(() => draw());

  tS.input.value = String(T);
  tS.out.value = T.toFixed(2);
  setSigma(sigma);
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

/** Minimum of a unimodal f on [a, b] by golden-section search. */
function goldenMin(f, a, b) {
  const g = (Math.sqrt(5) - 1) / 2;
  let x1 = b - g * (b - a), x2 = a + g * (b - a), f1 = f(x1), f2 = f(x2);
  for (let k = 0; k < 60 && b - a > 1e-10; k++) {
    if (f1 < f2) { b = x2; x2 = x1; f2 = f1; x1 = b - g * (b - a); f1 = f(x1); }
    else { a = x1; x1 = x2; f1 = f2; x2 = a + g * (b - a); f2 = f(x2); }
  }
  return (a + b) / 2;
}

const snap = (v) => Math.min(1, Math.max(0, Math.round(Number(v) * 100) / 100));
const fmt = (v) => String(Number(v.toFixed(2)));
const sgn = (v) => (v < 0 ? `−${Number((-v).toPrecision(6))}` : String(Number(v.toPrecision(6))));
