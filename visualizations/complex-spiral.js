// The terms of Σ n^(−s) for complex s = σ + it, drawn as arrows placed head to tail.
// Term n is an arrow of length n^(−σ), turned by −t·ln n radians (clockwise when t > 0).
// Illustrates: with a complex exponent, each power n^(−s) shrinks AND rotates; the chain of arrows
// spirals in towards ζ(s) when σ > 1, and never settles when σ ≤ 1.
//
// options: { sigma: 2, t: 3, n: 1000, zoom: false }   (n = number of terms, 1 … 100,000;
//          zoom frames the chain from its second point on, leaving out the long first arrow from 0)

import { c, sub, abs, rpow } from "../js/math/complex.js";
import { zeta } from "../js/math/zeta.js";
import { responsiveCanvas, onThemeChange, tokens, niceTicks, full } from "./lib/chart.js";

const SIGMA = [0.3, 3];
const T = [0, 30];
const N_MAX = 100000;
const N_STEPS = 50; // slider position k ↦ N = round(10^(k/10)), so 1 … 100,000
const ARROWS = 12; // the first few terms get arrowheads; the rest are drawn as one line
const PRESETS = [
  { sigma: 2, t: 0 },
  { sigma: 2, t: 3 },
  { sigma: 1.2, t: 8 },
  { sigma: 0.7, t: 5 },
];

export function mount(container, options = {}) {
  let sigma = clampTo(options.sigma ?? 2, SIGMA, 100);
  let t = clampTo(options.t ?? 3, T, 10);
  let N = Math.min(N_MAX, Math.max(1, Math.round(options.n ?? 1000)));
  let points = [];
  let zoom = !!options.zoom;

  // ---- DOM
  const controls = document.createElement("div");
  controls.className = "viz-controls";
  const slider = (label, [min, max], step) => {
    const input = Object.assign(document.createElement("input"), { type: "range", min: String(min), max: String(max), step: String(step) });
    input.setAttribute("aria-label", label);
    const out = document.createElement("output");
    const l = document.createElement("label");
    l.append(`${label} =`, input, out);
    return { input, out, label: l };
  };
  const sS = slider("σ", SIGMA, 0.01);
  const tS = slider("t", T, 0.1);
  const nS = slider("terms N", [0, N_STEPS], 1);
  const presetRow = document.createElement("div");
  presetRow.className = "viz-controls";
  presetRow.append("Try:");
  const presets = PRESETS.map((p) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = `s = ${fmtS(p.sigma, p.t)}`;
    b.addEventListener("click", () => set(p.sigma, p.t, N_MAX));
    return b;
  });
  presetRow.append(...presets);
  const zoomBtn = document.createElement("button");
  zoomBtn.type = "button";
  zoomBtn.textContent = "Zoom in on the spiral";
  zoomBtn.addEventListener("click", () => {
    zoom = !zoom;
    zoomBtn.setAttribute("aria-pressed", String(zoom));
    draw();
  });
  zoomBtn.setAttribute("aria-pressed", String(zoom));
  controls.append(sS.label, tS.label, nS.label, zoomBtn);
  const readout = document.createElement("p");
  readout.className = "viz-readout";
  readout.setAttribute("aria-live", "polite");
  container.append(presetRow, controls);
  const chart = responsiveCanvas(container, { height: 340, onResize: () => draw() });
  container.append(readout);

  // ---- computation
  function compute() {
    const neg = c(-sigma, -t);
    points = new Array(N + 1);
    points[0] = c(0, 0);
    let re = 0, im = 0;
    // Sum from the start so every intermediate tip is available for drawing.
    for (let n = 1; n <= N; n++) {
      const term = rpow(n, neg);
      re += term.re;
      im += term.im;
      points[n] = c(re, im);
    }
  }

  function draw() {
    if (!chart.width || !points.length) return;
    const { ctx, width: W, height: H } = chart;
    const tk = tokens();
    const converges = sigma > 1;
    const target = converges ? zeta(c(sigma, t)) : null;

    // View: fit the whole chain (and ζ(s)) with equal scales on both axes.
    // Zoomed: leave out the origin (the chain from the tip of the first arrow, 1, onwards).
    const from = zoom && N > 1 ? 1 : 0;
    let xmin = points[from].re, xmax = xmin, ymin = points[from].im, ymax = ymin;
    const stride = Math.max(1, Math.floor(points.length / 20000));
    const extend = (p) => {
      if (p.re < xmin) xmin = p.re;
      if (p.re > xmax) xmax = p.re;
      if (p.im < ymin) ymin = p.im;
      if (p.im > ymax) ymax = p.im;
    };
    for (let i = from; i < points.length; i += stride) extend(points[i]);
    extend(points.at(-1));
    if (target) extend(target);
    const pad = { l: 36, r: 16, t: 14, b: 26 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const minSpan = zoom ? 0.02 : 0.5;
    let spanX = Math.max(xmax - xmin, minSpan), spanY = Math.max(ymax - ymin, minSpan);
    spanX *= 1.1;
    spanY *= 1.1;
    const scale = Math.min(pw / spanX, ph / spanY);
    const cx = (xmin + xmax) / 2, cy = (ymin + ymax) / 2;
    const toX = (re) => pad.l + pw / 2 + (re - cx) * scale;
    const toY = (im) => pad.t + ph / 2 - (im - cy) * scale;
    const vis = { xmin: cx - pw / 2 / scale, xmax: cx + pw / 2 / scale, ymin: cy - ph / 2 / scale, ymax: cy + ph / 2 / scale };

    ctx.clearRect(0, 0, W, H);
    ctx.font = tk.font;
    // grid + axes
    ctx.lineWidth = 1;
    ctx.strokeStyle = tk.border;
    ctx.fillStyle = tk.muted;
    const xt = niceTicks(vis.xmin, vis.xmax, Math.max(3, Math.round(pw / 70)));
    const yt = niceTicks(vis.ymin, vis.ymax, Math.max(3, Math.round(ph / 60)));
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const v of xt) {
      const x = toX(v);
      ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + ph); ctx.stroke();
      ctx.fillText(num(v), x, pad.t + ph + 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of yt) {
      const y = toY(v);
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
      ctx.fillText(v === 0 ? "0" : `${num(v)}i`, pad.l - 5, y);
    }
    ctx.strokeStyle = tk.muted;
    if (vis.ymin <= 0 && vis.ymax >= 0) { ctx.beginPath(); ctx.moveTo(pad.l, toY(0)); ctx.lineTo(pad.l + pw, toY(0)); ctx.stroke(); }
    if (vis.xmin <= 0 && vis.xmax >= 0) { ctx.beginPath(); ctx.moveTo(toX(0), pad.t); ctx.lineTo(toX(0), pad.t + ph); ctx.stroke(); }

    // the long tail of the chain as one thin line
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.l, pad.t, pw, ph);
    ctx.clip();
    const first = Math.min(ARROWS, N);
    if (N > first) {
      ctx.strokeStyle = tk.series[0];
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(toX(points[first].re), toY(points[first].im));
      let lastX = NaN, lastY = NaN;
      for (let n = first + 1; n <= N; n++) {
        const x = toX(points[n].re), y = toY(points[n].im);
        if (Math.abs(x - lastX) + Math.abs(y - lastY) < 0.25 && n !== N) continue; // sub-pixel steps
        ctx.lineTo(x, y);
        lastX = x;
        lastY = y;
      }
      ctx.stroke();
    }
    // the first terms as arrows, alternating two colours so neighbours are told apart
    for (let n = 1; n <= first; n++) {
      const a = points[n - 1], b = points[n];
      arrow(ctx, toX(a.re), toY(a.im), toX(b.re), toY(b.im), tk.series[(n - 1) % 2], n <= 3 ? 2.5 : 1.75);
    }
    // labels for the first three arrows, where they're long enough to carry one
    ctx.fillStyle = tk.text;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    for (let n = 1; n <= Math.min(3, N); n++) {
      const a = points[n - 1], b = points[n];
      const len = abs(sub(b, a)) * scale;
      if (len < 34) continue;
      const mx = (toX(a.re) + toX(b.re)) / 2, my = (toY(a.im) + toY(b.im)) / 2;
      ctx.fillText(n === 1 ? "1" : `${n}⁻ˢ`, mx, my - 4);
    }
    // ζ(s) target and the tip
    if (target) {
      const x = toX(target.re), y = toY(target.im);
      ctx.strokeStyle = tk.text;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = tk.text;
      ctx.textAlign = x > pad.l + pw - 60 ? "right" : "left";
      ctx.textBaseline = "top";
      ctx.fillText("ζ(s)", x + (ctx.textAlign === "right" ? -9 : 9), y + 6);
    }
    const tip = points[N];
    ctx.fillStyle = tk.series[1];
    ctx.beginPath();
    ctx.arc(toX(tip.re), toY(tip.im), 3.5, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();

    renderReadout(tip, target);
    chart.canvas.setAttribute("aria-label",
      `The first ${full(N)} terms n^(−s) for s = ${fmtS(sigma, t)}, drawn as arrows head to tail in the complex plane. ${readout.textContent}`);
  }

  function renderReadout(tip, target) {
    const head = `s = ${fmtS(sigma, t)}, N = ${full(N)} term${N === 1 ? "" : "s"}: the chain ends at ${fixed4(tip)}.`;
    if (target) {
      const gap = abs(sub(tip, target));
      readout.textContent = `${head} ζ(s) = ${fixed4(target)}, ${gap < 5e-5 ? "less than 0.0001" : gap.toFixed(4)} away.`;
    } else {
      readout.textContent = `${head} With σ ≤ 1 the arrows shrink too slowly: adding more terms keeps the tip moving, so the sum has no value here.`;
    }
  }

  // ---- controls
  let frame = 0;
  function set(sg, tt, n, fromSlider = false) {
    sigma = clampTo(sg, SIGMA, 100);
    t = clampTo(tt, T, 10);
    N = Math.min(N_MAX, Math.max(1, Math.round(n)));
    if (fromSlider !== "s") sS.input.value = String(sigma);
    if (fromSlider !== "t") tS.input.value = String(t);
    if (fromSlider !== "n") nS.input.value = String(Math.round(10 * Math.log10(N)));
    sS.out.value = fmt(sigma);
    tS.out.value = fmt(t);
    nS.out.value = full(N);
    presets.forEach((b, i) => b.setAttribute("aria-pressed", String(PRESETS[i].sigma === sigma && PRESETS[i].t === t)));
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = 0;
      compute();
      draw();
    });
  }
  sS.input.addEventListener("input", () => set(Number(sS.input.value), t, N, "s"));
  tS.input.addEventListener("input", () => set(sigma, Number(tS.input.value), N, "t"));
  nS.input.addEventListener("input", () => set(sigma, t, Math.round(10 ** (Number(nS.input.value) / 10)), "n"));
  const stopTheme = onThemeChange(() => draw());

  set(sigma, t, N);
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

function arrow(ctx, x1, y1, x2, y2, color, width) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 0.5) return;
  const head = Math.min(9, len * 0.4);
  const ang = Math.atan2(y2 - y1, x2 - x1);
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - head * 0.6 * Math.cos(ang), y2 - head * 0.6 * Math.sin(ang));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - 0.4), y2 - head * Math.sin(ang - 0.4));
  ctx.lineTo(x2 - head * Math.cos(ang + 0.4), y2 - head * Math.sin(ang + 0.4));
  ctx.closePath();
  ctx.fill();
}

/** a ± bi with exactly 4 decimals (the imaginary part is left out when it is exactly 0). */
function fixed4(z) {
  const im = z.im === 0 ? "" : ` ${z.im < 0 ? "−" : "+"} ${Math.abs(z.im).toFixed(4)}i`;
  return `${z.re < 0 ? "−" : ""}${Math.abs(z.re).toFixed(4)}${im}`;
}
const clampTo =(v, [min, max], q) => Math.min(max, Math.max(min, Math.round(Number(v) * q) / q));
const fmt = (v) => String(Number(v.toFixed(2)));
const fmtS = (sg, tt) => (tt === 0 ? fmt(sg) : `${fmt(sg)} + ${fmt(tt)}i`);
const num = (v) => (v < 0 ? `−${Number((-v).toPrecision(6))}` : String(Number(v.toPrecision(6))));
