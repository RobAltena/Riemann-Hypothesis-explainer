// Map of the s-plane around the critical strip: the pole at s = 1, the trivial zeros at −2, −4, −6,
// the critical strip 0 < σ < 1, the critical line σ = ½, and the computed non-trivial zeros from
// data/zeros.json (with their mirror images below the real axis).
// Illustrates: where the zeros of ζ are, and what the Riemann Hypothesis claims about them.
//
// options: { tMax: 30, height: 400, xRange: [-7, 3], zeroFree: false }
//   tMax      the height shown at first (the view runs from −tMax to tMax); buttons change it
//   xRange    the σ range shown; e.g. [-0.15, 1.15] to zoom in on the strip
//   zeroFree  shade the proven zero-free region near σ = 1 (and its mirror image near σ = 0), drawn
//             from ZERO_FREE below: no zeros with σ ≥ 1 − 1/(R₀ ln|t|) for |t| ≥ 2 (Mossinghoff,
//             Trudgian and Yang, R₀ = 5.558691). The page citing it must quote the same constant.
//
// Test hook: the canvas carries data-map='{"l","t","w","h","xmin","xmax","ymin","ymax"}' (plot area in
// CSS px and the plane coordinates of its edges).

import { responsiveCanvas, onThemeChange, tokens, niceTicks, full } from "./lib/chart.js";
import { loadZeros, countUpTo } from "./lib/zeros-data.js";

/** The explicit classical zero-free region drawn by the overlay (and quoted on evidence.html). */
export const ZERO_FREE = {
  R0: 5.558691,
  tMin: 2,
  source: "M. J. Mossinghoff, T. S. Trudgian and A. Yang, Explicit zero-free regions for the Riemann zeta-function, Research in Number Theory, doi:10.1007/s40993-023-00498-y (arXiv:2212.06867)",
};
/** Left edge of the zero-free region at height t: no zeros with σ ≥ this (for |t| ≥ tMin). */
export const zeroFreeEdge = (t) => 1 - 1 / (ZERO_FREE.R0 * Math.log(Math.abs(t)));
const HEIGHTS = [
  { t: 30, label: "t up to 30" },
  { t: 100, label: "up to 100" },
  { t: 1000, label: "up to 1,000" },
  { t: 10000, label: "all 10,000" },
];

export function mount(container, options = {}) {
  let tMax = Math.max(15, Number(options.tMax) || 30);
  let zeros = null, loadError = null, hoverIdx = null, destroyed = false;
  const X = Array.isArray(options.xRange) && options.xRange[1] > options.xRange[0] ? options.xRange.map(Number) : [-7, 3];
  const zeroFree = !!options.zeroFree;

  const controls = document.createElement("div");
  controls.className = "viz-controls";
  const buttons = HEIGHTS.map((h) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = h.label;
    b.addEventListener("click", () => setT(h.t));
    return b;
  });
  controls.append(...buttons);
  const readout = document.createElement("p");
  readout.className = "viz-readout";
  readout.setAttribute("aria-live", "polite");
  container.append(controls);
  const chart = responsiveCanvas(container, { height: Math.max(260, Number(options.height) || 400), onResize: () => draw() });
  container.append(readout);

  let geo = null;
  function draw() {
    if (!chart.width) return;
    const { ctx, width: W, height: H } = chart;
    const tk = tokens();
    const pad = { l: 52, r: 12, t: 8, b: 22 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const toX = (s) => pad.l + ((s - X[0]) / (X[1] - X[0])) * pw;
    const toY = (t) => pad.t + ((tMax - t) / (2 * tMax)) * ph;
    geo = { toX, toY, pad, pw, ph };
    chart.canvas.dataset.map = JSON.stringify({ l: pad.l, t: pad.t, w: pw, h: ph, xmin: X[0], xmax: X[1], ymin: -tMax, ymax: tMax });
    ctx.clearRect(0, 0, W, H);
    ctx.font = tk.font;

    // critical strip
    ctx.fillStyle = tk.surface;
    ctx.fillRect(toX(0), pad.t, toX(1) - toX(0), ph);
    ctx.strokeStyle = tk.border;
    ctx.lineWidth = 1;
    for (const s of [0, 1]) { ctx.beginPath(); ctx.moveTo(toX(s), pad.t); ctx.lineTo(toX(s), pad.t + ph); ctx.stroke(); }
    // proven zero-free region, one pixel row at a time, from the formula
    if (zeroFree) {
      ctx.fillStyle = tk.series[2];
      ctx.globalAlpha = 0.55;
      for (let y = pad.t; y < pad.t + ph; y++) {
        const t = tMax - ((y + 0.5 - pad.t) / ph) * 2 * tMax;
        if (Math.abs(t) < ZERO_FREE.tMin) continue;
        const edge = zeroFreeEdge(t);
        ctx.fillRect(toX(edge), y, toX(1) - toX(edge), 1);
        ctx.fillRect(toX(0), y, toX(1 - edge) - toX(0), 1);
      }
      ctx.globalAlpha = 1;
    }
    // grid + axes
    ctx.fillStyle = tk.muted;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of niceTicks(-tMax, tMax, 6)) {
      ctx.strokeStyle = tk.border;
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.moveTo(pad.l, toY(v)); ctx.lineTo(pad.l + pw, toY(v)); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillText(v === 0 ? "0" : `${v < 0 ? "−" : ""}${full(Math.abs(v))}i`, pad.l - 5, toY(v));
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const wide = X[1] - X[0] > 3;
    const xTicks = wide ? [] : niceTicks(X[0], X[1], Math.max(3, Math.round(pw / 70)));
    if (wide) for (let s = Math.ceil(X[0]); s <= X[1]; s++) if (!(s % 2) || s === 1) xTicks.push(s);
    for (const s of xTicks) ctx.fillText(s < 0 ? `−${-s}` : String(Number(s.toFixed(2))), toX(s), pad.t + ph + 5);
    ctx.strokeStyle = tk.muted;
    ctx.beginPath(); ctx.moveTo(pad.l, toY(0)); ctx.lineTo(pad.l + pw, toY(0)); ctx.stroke();
    // critical line
    ctx.strokeStyle = tk.text;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(toX(0.5), pad.t); ctx.lineTo(toX(0.5), pad.t + ph); ctx.stroke();
    ctx.setLineDash([]);

    // labels for the line and the strip, in the top-left, pointing right at them
    ctx.fillStyle = tk.text;
    ctx.textBaseline = "top";
    ctx.textAlign = "right";
    const lx = toX(0) - 6;
    const bgText = (text, y) => {
      const w = ctx.measureText(text).width;
      ctx.fillStyle = tk.bg;
      ctx.fillRect(lx - w - 2, y - 1, w + 4, 15);
      ctx.fillStyle = tk.text;
      ctx.fillText(text, lx, y);
    };
    if (lx - pad.l > 125) {
      bgText("critical line σ = ½ →", pad.t + 4);
      bgText("critical strip →", pad.t + 20);
    }

    // pole at s = 1
    const px = toX(1), py = toY(0);
    ctx.strokeStyle = tk.text;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px - 5, py - 5); ctx.lineTo(px + 5, py + 5);
    ctx.moveTo(px + 5, py - 5); ctx.lineTo(px - 5, py + 5);
    ctx.stroke();
    ctx.fillStyle = tk.text;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText("pole", px + 7, py - 3);

    // trivial zeros (when the view reaches them)
    const trivial = [-2, -4, -6].filter((s) => s >= X[0] && s <= X[1]);
    ctx.fillStyle = tk.series[1];
    for (const s of trivial) {
      ctx.beginPath();
      ctx.arc(toX(s), toY(0), 4.5, 0, 2 * Math.PI);
      ctx.fill();
    }
    if (trivial.length) {
      ctx.fillStyle = tk.text;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText("trivial zeros", toX(trivial[Math.floor(trivial.length / 2)]), toY(0) + 8);
    }

    // non-trivial zeros (computed), mirrored below the axis
    const n = zeros ? countUpTo(zeros, tMax) : 0;
    if (zeros) {
      const r = n > 200 ? 1.5 : n > 40 ? 2.5 : 4.5;
      ctx.fillStyle = tk.series[0];
      for (let i = 0; i < n; i++) {
        for (const sign of [1, -1]) {
          ctx.beginPath();
          ctx.arc(toX(0.5), toY(sign * zeros[i]), r, 0, 2 * Math.PI);
          ctx.fill();
        }
      }
      // values next to the first few, when there is room
      if (n <= 12 && W - (toX(1) + 10) >= ctx.measureText("½ + 99.99i").width) {
        ctx.fillStyle = tk.muted;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        for (let i = 0; i < n; i++) ctx.fillText(`½ + ${zeros[i].toFixed(2)}i`, toX(1) + 10, toY(zeros[i]));
      }
      if (hoverIdx !== null && hoverIdx < n) {
        ctx.strokeStyle = tk.text;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(toX(0.5), toY(zeros[hoverIdx]), 8, 0, 2 * Math.PI);
        ctx.stroke();
      }
    }

    renderReadout(n);
    chart.canvas.setAttribute("aria-label",
      `Map of the complex s-plane from σ = ${X[0]} to ${X[1]} and t = −${full(tMax)} to ${full(tMax)}: the critical strip 0 < σ < 1 shaded, ` +
      `the critical line σ = ½ dashed, the pole at s = 1, ` +
      (trivial.length ? `the trivial zeros at ${trivial.map((s) => `−${-s}`).join(", ")}, ` : "") +
      (zeroFree ? `the proven zero-free region σ ≥ 1 − 1/(${ZERO_FREE.R0} ln|t|) and its mirror image shaded green, ` : "") +
      `and ${n} computed non-trivial zeros on the critical line with their mirror images.`);
  }

  function renderReadout(n) {
    if (loadError) {
      readout.textContent = `The table of zeros could not be loaded (${loadError}).`;
    } else if (!zeros) {
      readout.textContent = "Loading the table of zeros…";
    } else if (hoverIdx !== null && hoverIdx < n) {
      const g = zeros[hoverIdx];
      readout.textContent = `Zero #${full(hoverIdx + 1)}: ½ + ${g.toFixed(6)}i, and its mirror image ½ − ${g.toFixed(6)}i.`;
    } else {
      const shown = tMax >= zeros.at(-1) ? `all ${full(n)} zeros in this site's table (0 < t ≤ ${zeros.at(-1).toFixed(2)})` : `the ${full(n)} non-trivial zeros with 0 < t ≤ ${full(tMax)}`;
      const zf = zeroFree
        ? ` Green: proven to contain no zeros, σ ≥ 1 − 1/(${ZERO_FREE.R0} ln|t|) for |t| ≥ 2 and its mirror image near σ = 0; at t = ${full(tMax)} the band is ${(1 - zeroFreeEdge(tMax)).toFixed(3)} wide.`
        : "";
      readout.textContent = `Showing ${shown}, and their mirror images below the real axis. Every one lies on the critical line.${zf} Point at a zero to read its value.`;
    }
  }

  function setT(t) {
    tMax = t;
    hoverIdx = null;
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(HEIGHTS[i].t === t)));
    draw();
  }

  chart.canvas.addEventListener("pointermove", (e) => {
    if (!geo || !zeros) return;
    const r = chart.canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, bestD = 10;
    if (Math.abs(x - geo.toX(0.5)) < 12) {
      const n = countUpTo(zeros, tMax);
      const t = Math.abs(tMax - ((y - geo.pad.t) / geo.ph) * 2 * tMax);
      const i0 = countUpTo(zeros, t);
      for (let i = Math.max(0, i0 - 3); i < Math.min(n, i0 + 3); i++) {
        for (const sign of [1, -1]) {
          const d = Math.hypot(x - geo.toX(0.5), y - geo.toY(sign * zeros[i]));
          if (d < bestD) { bestD = d; best = i; }
        }
      }
    }
    if (best !== hoverIdx) {
      hoverIdx = best;
      draw();
    }
  });
  chart.canvas.addEventListener("pointerleave", () => {
    if (hoverIdx !== null) { hoverIdx = null; draw(); }
  });
  const stopTheme = onThemeChange(() => draw());

  setT(tMax);
  loadZeros().then(
    (d) => { if (!destroyed) { zeros = d.zeros; draw(); } },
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
