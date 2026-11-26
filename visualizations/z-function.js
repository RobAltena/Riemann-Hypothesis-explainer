// Hardy's Z-function along the critical line: Z(t) is real, |Z(t)| = |ζ(½ + it)|, so every sign change
// of Z is a zero of ζ on the critical line. The computed zeros from data/zeros.json are marked.
// Illustrates: how zeros on the line are found, by watching a real-valued curve cross the axis.
//
// options: { t0: 0, width: 50 }   (the window t0 … t0 + width; presets and pan buttons move it)
//
// Test hook: the canvas carries data-map='{"l","t","w","h","xmin","xmax","ymin","ymax"}'.

import { hardyZ } from "../js/math/zeta.js";
import { responsiveCanvas, onThemeChange, tokens, niceTicks, full } from "./lib/chart.js";
import { loadZeros, countUpTo, nearestIndex } from "./lib/zeros-data.js";

const SAMPLES = 2000;
const T_LIMIT = 9870; // the table of zeros ends at t ≈ 9877.78
const PRESETS = [
  { label: "First zeros", t0: 0, width: 50 },
  { label: "Near t = 1,000", t0: 1000, width: 30 },
  { label: "Lehmer's pair (t ≈ 7005)", t0: 7004.95, width: 0.25 },
];

export function mount(container, options = {}) {
  let width = Math.min(200, Math.max(0.1, Number(options.width) || 50));
  let t0 = clampT0(Number(options.t0) || 0, width);
  let ts = [], vals = [], zeros = null, loadError = null, hoverT = null, destroyed = false;

  // ---- DOM
  const presetRow = document.createElement("div");
  presetRow.className = "viz-controls";
  const presets = PRESETS.map((p) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = p.label;
    b.addEventListener("click", () => setWindow(p.t0, p.width));
    return b;
  });
  presetRow.append(...presets);
  const controls = document.createElement("div");
  controls.className = "viz-controls";
  const left = Object.assign(document.createElement("button"), { type: "button", textContent: "← Pan" });
  const right = Object.assign(document.createElement("button"), { type: "button", textContent: "Pan →" });
  left.addEventListener("click", () => setWindow(t0 - width / 2, width));
  right.addEventListener("click", () => setWindow(t0 + width / 2, width));
  const startInput = Object.assign(document.createElement("input"), { type: "number", min: "0", max: String(T_LIMIT), step: "any" });
  const startLabel = document.createElement("label");
  startLabel.append("start t =", startInput);
  startInput.addEventListener("change", () => {
    const v = Number(startInput.value);
    if (Number.isFinite(v)) setWindow(v, width);
  });
  controls.append(left, right, startLabel);
  const legend = document.createElement("div");
  legend.className = "viz-legend";
  const readout = document.createElement("p");
  readout.className = "viz-readout";
  readout.setAttribute("aria-live", "polite");
  container.append(presetRow, controls);
  const chart = responsiveCanvas(container, { height: 300, onResize: () => draw() });
  container.append(legend, readout);
  legend.append(keyItem("var(--series-1)", "Z(t)"), keyItem("var(--series-2)", "zeros in this site's table", true));

  // ---- computation
  function compute() {
    ts = new Array(SAMPLES + 1);
    vals = new Array(SAMPLES + 1);
    for (let i = 0; i <= SAMPLES; i++) {
      const t = t0 + (width * i) / SAMPLES;
      ts[i] = t;
      vals[i] = t === 0 ? hardyZ(1e-9) : hardyZ(t);
    }
  }
  const signChanges = () => {
    let k = 0;
    for (let i = 1; i < vals.length; i++) if (vals[i - 1] * vals[i] < 0) k++;
    return k;
  };
  const zerosInView = () => (zeros ? [countUpTo(zeros, t0), countUpTo(zeros, t0 + width)] : [0, 0]);

  let geo = null;
  function draw() {
    if (!chart.width || !vals.length) return;
    const { ctx, width: W, height: H } = chart;
    const tk = tokens();
    const pad = { l: 44, r: 26, t: 12, b: 26 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const yMax = Math.max(1e-3, ...vals.map(Math.abs)) * 1.1;
    const toX = (t) => pad.l + ((t - t0) / width) * pw;
    const toY = (v) => pad.t + ((yMax - v) / (2 * yMax)) * ph;
    geo = { pad, pw, toX };
    chart.canvas.dataset.map = JSON.stringify({ l: pad.l, t: pad.t, w: pw, h: ph, xmin: t0, xmax: t0 + width, ymin: -yMax, ymax: yMax });
    ctx.clearRect(0, 0, W, H);
    ctx.font = tk.font;
    ctx.lineWidth = 1;
    // grid
    ctx.fillStyle = tk.muted;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of niceTicks(-yMax, yMax, 5)) {
      ctx.strokeStyle = tk.border;
      ctx.beginPath(); ctx.moveTo(pad.l, toY(v)); ctx.lineTo(pad.l + pw, toY(v)); ctx.stroke();
      ctx.fillText(num(v), pad.l - 5, toY(v));
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const v of niceTicks(t0, t0 + width, Math.max(3, Math.round(pw / 80)))) {
      ctx.strokeStyle = tk.border;
      ctx.beginPath(); ctx.moveTo(toX(v), pad.t); ctx.lineTo(toX(v), pad.t + ph); ctx.stroke();
      ctx.fillText(num(v), toX(v), pad.t + ph + 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText("t →", pad.l + pw, pad.t + ph - 2);
    ctx.strokeStyle = tk.muted;
    ctx.beginPath(); ctx.moveTo(pad.l, toY(0)); ctx.lineTo(pad.l + pw, toY(0)); ctx.stroke();

    // zeros from the table
    const [a, b] = zerosInView();
    ctx.fillStyle = tk.series[1];
    for (let i = a; i < b; i++) {
      const x = toX(zeros[i]), y = toY(0);
      ctx.beginPath();
      ctx.moveTo(x, y - 1);
      ctx.lineTo(x - 5, y + 8);
      ctx.lineTo(x + 5, y + 8);
      ctx.closePath();
      ctx.fill();
    }
    // Z(t)
    ctx.strokeStyle = tk.series[0];
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < ts.length; i++) {
      const x = toX(ts[i]), y = toY(vals[i]);
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();
    if (hoverT !== null) {
      ctx.strokeStyle = tk.text;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(toX(hoverT), pad.t); ctx.lineTo(toX(hoverT), pad.t + ph); ctx.stroke();
      ctx.setLineDash([]);
    }
    renderReadout(a, b);
    chart.canvas.setAttribute("aria-label", `Hardy's Z-function for t from ${num(t0)} to ${num(t0 + width)}. ${readout.textContent}`);
  }

  function renderReadout(a, b) {
    if (loadError) {
      readout.textContent = `The table of zeros could not be loaded (${loadError}).`;
      return;
    }
    if (hoverT !== null) {
      const z = hardyZ(hoverT);
      let text = `t = ${hoverT.toFixed(4)}: Z(t) = ${z.toFixed(4)}.`;
      if (zeros) {
        const k = nearestIndex(zeros, hoverT);
        text += ` Nearest zero in the table: #${full(k + 1)}, at t = ${zeros[k].toFixed(6)}.`;
      }
      readout.textContent = text;
      return;
    }
    const k = signChanges();
    const range = `t from ${num(t0)} to ${num(t0 + width)}`;
    if (!zeros) {
      readout.textContent = `${range}: Z(t) changes sign ${k} time${k === 1 ? "" : "s"}. Loading the table of zeros…`;
      return;
    }
    const m = b - a;
    readout.textContent = `${range}: Z(t) changes sign ${k} time${k === 1 ? "" : "s"}` +
      (k === m ? `, once at each of the ${m} zero${m === 1 ? "" : "s"} in the table (▲).` : `; the table lists ${m} zero${m === 1 ? "" : "s"} here (▲).`) +
      " Point at the curve to read off values.";
  }

  // ---- controls
  let frame = 0;
  function setWindow(start, w) {
    width = w;
    t0 = clampT0(start, w);
    hoverT = null;
    startInput.value = String(Number(t0.toFixed(4)));
    presets.forEach((b, i) => b.setAttribute("aria-pressed", String(PRESETS[i].t0 === t0 && PRESETS[i].width === width)));
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = 0;
      compute();
      draw();
    });
  }
  chart.canvas.addEventListener("pointermove", (e) => {
    if (!geo) return;
    const x = e.clientX - chart.canvas.getBoundingClientRect().left;
    hoverT = x >= geo.pad.l && x <= geo.pad.l + geo.pw ? t0 + ((x - geo.pad.l) / geo.pw) * width : null;
    draw();
  });
  chart.canvas.addEventListener("pointerleave", () => {
    hoverT = null;
    draw();
  });
  const stopTheme = onThemeChange(() => draw());

  setWindow(t0, width);
  compute();
  draw();
  loadZeros().then(
    (d) => { if (!destroyed) { zeros = d.zeros; draw(); } },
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

function keyItem(color, text, triangle = false) {
  const s = document.createElement("span");
  if (triangle) {
    const k = document.createElement("span");
    k.textContent = "▲ ";
    k.style.color = color;
    s.append(k, text);
  } else {
    const k = document.createElement("span");
    k.className = "key";
    k.style.borderTopColor = color;
    s.append(k, text);
  }
  return s;
}

const clampT0 = (t, w) => Math.min(T_LIMIT - w, Math.max(0, t));
function num(v) {
  const a = Math.abs(v);
  const s = a === 0 ? "0" : a >= 100 ? full(a, a % 1 ? 2 : 0) : String(Number(a.toPrecision(4)));
  return v < 0 ? `−${s}` : s;
}
