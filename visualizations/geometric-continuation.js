// The geometric series 1 + x + x² + … next to the function 1/(1 − x), for real x.
// Illustrates analytic continuation in its simplest form: inside −1 < x < 1 the partial sums close in
// on 1/(1 − x); outside they never settle, while 1/(1 − x) carries on as a perfectly good function
// (except at x = 1, its pole). At x = 2 the series runs off as 1, 3, 7, 15, … yet 1/(1 − x) = −1.
//
// options: { x: 0.5, n: 20 }   (n = number of terms in the partial sum, 1 … 40)

import { responsiveCanvas, onThemeChange, tokens, niceTicks } from "./lib/chart.js";

const X = [-2.5, 3];
const Y = [-5, 7];
const N_MAX = 40;
const PRESETS = [0.5, -1, 2];

/** 1 + x + … + x^(n−1) */
export function partialSum(x, n) {
  let s = 0, p = 1;
  for (let k = 0; k < n; k++) {
    s += p;
    p *= x;
  }
  return s;
}

export function mount(container, options = {}) {
  let x = snap(options.x ?? 0.5);
  let N = Math.min(N_MAX, Math.max(1, Math.round(options.n ?? 20)));

  // ---- DOM
  const presetRow = document.createElement("div");
  presetRow.className = "viz-controls";
  presetRow.append("Try:");
  const presets = PRESETS.map((v) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = `x = ${minus(v)}`;
    b.addEventListener("click", () => set(v, N));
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
  const xs = slider("x", X[0], X[1], 0.05);
  const ns = slider("terms N", 1, N_MAX, 1);
  controls.append(xs.l, ns.l);
  const legend = document.createElement("div");
  legend.className = "viz-legend";
  const readout = document.createElement("p");
  readout.className = "viz-readout";
  readout.setAttribute("aria-live", "polite");
  container.append(presetRow, controls);
  const chart = responsiveCanvas(container, { height: 320, onResize: () => draw() });
  container.append(legend, readout);

  function draw() {
    if (!chart.width) return;
    const { ctx, width: W, height: H } = chart;
    const tk = tokens();
    const pad = { l: 34, r: 12, t: 12, b: 24 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const toX = (v) => pad.l + ((v - X[0]) / (X[1] - X[0])) * pw;
    const toY = (v) => pad.t + ((Y[1] - v) / (Y[1] - Y[0])) * ph;
    ctx.clearRect(0, 0, W, H);
    ctx.font = tk.font;

    // where the series converges
    ctx.fillStyle = tk.surface;
    ctx.fillRect(toX(-1), pad.t, toX(1) - toX(-1), ph);
    ctx.fillStyle = tk.muted;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("series converges", (toX(-1) + toX(1)) / 2, pad.t + 4);

    // grid and axes
    ctx.strokeStyle = tk.border;
    ctx.lineWidth = 1;
    ctx.fillStyle = tk.muted;
    for (const v of niceTicks(X[0], X[1], Math.max(4, Math.round(pw / 60)))) {
      ctx.beginPath(); ctx.moveTo(toX(v), pad.t); ctx.lineTo(toX(v), pad.t + ph); ctx.stroke();
      ctx.textBaseline = "top";
      ctx.fillText(minus(v), toX(v), pad.t + ph + 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of niceTicks(Y[0], Y[1], 6)) {
      ctx.beginPath(); ctx.moveTo(pad.l, toY(v)); ctx.lineTo(pad.l + pw, toY(v)); ctx.stroke();
      ctx.fillText(minus(v), pad.l - 5, toY(v));
    }
    ctx.strokeStyle = tk.muted;
    ctx.beginPath(); ctx.moveTo(pad.l, toY(0)); ctx.lineTo(pad.l + pw, toY(0)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(toX(0), pad.t); ctx.lineTo(toX(0), pad.t + ph); ctx.stroke();
    // the pole of 1/(1 − x)
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(toX(1), pad.t); ctx.lineTo(toX(1), pad.t + ph); ctx.stroke();
    ctx.setLineDash([]);

    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.l, pad.t, pw, ph);
    ctx.clip();
    const curve = (f, color, width, from, to) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      let pen = false;
      for (let px = toX(from); px <= toX(to) + 0.01; px += 1) {
        const xv = X[0] + ((px - pad.l) / pw) * (X[1] - X[0]);
        const yv = f(xv);
        const py = toY(Math.max(Y[0] - 50, Math.min(Y[1] + 50, yv)));
        if (!Number.isFinite(yv)) { pen = false; continue; }
        if (pen) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        pen = true;
      }
      ctx.stroke();
    };
    const g = (v) => 1 / (1 - v);
    // 1/(1 − x) drawn wide underneath, so it still shows where the partial sum lies on top of it
    curve(g, tk.series[0], 5, X[0], 0.995);
    curve(g, tk.series[0], 5, 1.005, X[1]);
    curve((v) => partialSum(v, N), tk.series[1], 2, X[0], X[1]);

    // the chosen x
    ctx.strokeStyle = tk.text;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(toX(x), pad.t); ctx.lineTo(toX(x), pad.t + ph); ctx.stroke();
    ctx.setLineDash([]);
    const dot = (yv, color, r) => {
      if (!Number.isFinite(yv) || yv < Y[0] || yv > Y[1]) return;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(toX(x), toY(yv), r, 0, 2 * Math.PI);
      ctx.fill();
      ctx.strokeStyle = tk.bg;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    };
    if (x !== 1) dot(g(x), tk.series[0], 6);
    dot(partialSum(x, N), tk.series[1], 3.5);
    ctx.restore();

    legend.replaceChildren(item(0, "1/(1 − x)"), item(1, `${N === 1 ? "1" : N === 2 ? "1 + x" : `1 + x + … + x${sup(N - 1)}`} (first ${N} term${N === 1 ? "" : "s"})`));
    renderReadout();
    chart.canvas.setAttribute("aria-label", `The function 1/(1 − x) and the sum of the first ${N} terms of 1 + x + x² + … for x from −2.5 to 3. ${readout.textContent}`);
  }

  function item(i, text) {
    const s = document.createElement("span");
    const k = document.createElement("span");
    k.className = "key";
    k.style.borderTopColor = `var(--series-${i + 1})`;
    s.append(k, text);
    return s;
  }

  function renderReadout() {
    const first = Array.from({ length: Math.min(5, N) }, (_, k) => num(partialSum(x, k + 1)));
    const seq = `partial sums ${first.join(", ")}${N > 5 ? ", …" : ""}`;
    const after = `after ${N} term${N === 1 ? "" : "s"}: ${num(partialSum(x, N))}`;
    const xs = minus(x);
    if (x === 1) {
      readout.textContent = `x = 1: ${seq} grow without limit, and 1/(1 − x) is undefined here (it would mean dividing by 0). This is the pole.`;
    } else if (Math.abs(x) < 1) {
      readout.textContent = `x = ${xs}: ${seq}; ${after}. They approach 1/(1 − x) = ${num(1 / (1 - x))}.`;
    } else {
      readout.textContent = `x = ${xs}: ${seq}; ${after}. They never settle (the series diverges for x ≤ −1 and x ≥ 1), but 1/(1 − x) = ${num(1 / (1 - x))} is a perfectly good number.`;
    }
  }

  let frame = 0;
  function set(xv, n, from = "") {
    x = snap(xv);
    N = Math.min(N_MAX, Math.max(1, Math.round(n)));
    if (from !== "x") xs.input.value = String(x);
    if (from !== "n") ns.input.value = String(N);
    xs.out.value = minus(x);
    ns.out.value = String(N);
    presets.forEach((b, i) => b.setAttribute("aria-pressed", String(PRESETS[i] === x)));
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = 0;
      draw();
    });
  }
  xs.input.addEventListener("input", () => set(Number(xs.input.value), N, "x"));
  ns.input.addEventListener("input", () => set(x, Number(ns.input.value), "n"));
  const stopTheme = onThemeChange(() => draw());

  set(x, N);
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

const sup = (n) => String(n).replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]);
const snap = (v) => Math.min(X[1], Math.max(X[0], Math.round(Number(v) * 20) / 20));
const minus = (v) => (v < 0 ? `−${Number((-v).toFixed(2))}` : String(Number(v.toFixed(2))));
const num = (v) => {
  const s = Math.abs(v).toLocaleString("en-US", { maximumSignificantDigits: 7 });
  return v < 0 ? `−${s}` : s;
};
