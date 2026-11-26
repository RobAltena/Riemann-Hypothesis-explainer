// Line chart against a logarithmic x axis (number of terms N = 1 … 10^k), for convergence plots.
// Draw-only helper: the caller owns state, controls and the canvas (lib/chart.js responsiveCanvas).

import { tokens, niceTicks, compact, spreadLabels } from "./chart.js";

export const MARGIN = { left: 52, right: 100, top: 14, bottom: 30 };

/** About `count` log-spaced integers from 1 to nMax, ascending, deduplicated. */
export function logSamples(nMax, count = 400) {
  const out = [];
  const top = Math.log10(nMax);
  for (let k = 0; k <= count; k++) {
    const n = Math.round(10 ** ((top * k) / count));
    if (n !== out.at(-1)) out.push(n);
  }
  if (out.at(-1) !== nMax) out.push(nMax);
  return out;
}

/**
 * series: [{ name, color: 0|1|2, dashed?, xs: number[], ys: number[] }]
 * refs:   [{ name, y }]  horizontal reference lines (muted, dashed, direct-labelled)
 * Returns { X, invX, Y } for hover handling.
 */
export function drawLogXChart(chart, { nMax, yMin, yMax, series, refs = [], markerN = null }) {
  const { ctx, width: w, height: h } = chart;
  const t = tokens();
  const M = MARGIN;
  const pw = Math.max(40, w - M.left - M.right);
  const ph = h - M.top - M.bottom;
  const lmax = Math.log10(nMax);
  const X = (n) => M.left + (Math.log10(n) / lmax) * pw;
  const invX = (px) => 10 ** (((px - M.left) / pw) * lmax);
  const Y = (y) => M.top + ph - ((y - yMin) / (yMax - yMin)) * ph;

  ctx.clearRect(0, 0, w, h);
  ctx.font = t.font;
  ctx.lineWidth = 1;

  // y grid + labels
  ctx.strokeStyle = t.border;
  ctx.fillStyle = t.muted;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (const v of niceTicks(yMin, yMax, 5)) {
    const y = Math.round(Y(v)) + 0.5;
    ctx.globalAlpha = 0.6;
    seg(ctx, M.left, y, M.left + pw, y);
    ctx.globalAlpha = 1;
    ctx.fillText(compact(v), M.left - 8, y);
  }
  // x axis: powers of ten
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  seg(ctx, M.left, M.top + ph + 0.5, M.left + pw, M.top + ph + 0.5);
  const every = pw < 260 ? 2 : 1;
  for (let k = 0; k <= Math.floor(lmax); k++) {
    const x = Math.round(X(10 ** k)) + 0.5;
    seg(ctx, x, M.top + ph, x, M.top + ph + 4);
    if (k % every === 0 || k === Math.floor(lmax)) ctx.fillText(compact(10 ** k), x, M.top + ph + 8);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(M.left, M.top - 2, pw + 2, ph + 4);
  ctx.clip();
  for (const r of refs) {
    ctx.strokeStyle = t.muted;
    ctx.setLineDash([3, 4]);
    seg(ctx, M.left, Y(r.y), M.left + pw, Y(r.y));
  }
  for (const s of series) {
    ctx.strokeStyle = t.series[s.color];
    ctx.lineWidth = 2;
    ctx.setLineDash(s.dashed ? [6, 4] : []);
    ctx.beginPath();
    s.xs.forEach((n, i) => (i ? ctx.lineTo(X(n), Y(s.ys[i])) : ctx.moveTo(X(n), Y(s.ys[i]))));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  if (markerN) {
    ctx.strokeStyle = t.muted;
    ctx.lineWidth = 1;
    const x = Math.round(X(markerN)) + 0.5;
    seg(ctx, x, M.top, x, M.top + ph);
  }
  ctx.restore();

  // direct labels: series (keyed by a stroke) and refs (keyed by a dashed muted stroke)
  const items = [
    ...series.map((s) => ({ name: s.name, y: Y(s.ys.at(-1)), stroke: t.series[s.color], dash: s.dashed ? [4, 3] : [] })),
    ...refs.map((r) => ({ name: r.name, y: Y(r.y), stroke: t.muted, dash: [2, 3] })),
  ];
  const ys = spreadLabels(items.map((i) => Math.min(Math.max(i.y, M.top), M.top + ph)), 16, M.top + 6, M.top + ph - 6);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  items.forEach((it, i) => {
    const x = M.left + pw + 8;
    ctx.strokeStyle = it.stroke;
    ctx.lineWidth = 2;
    ctx.setLineDash(it.dash);
    seg(ctx, x, ys[i], x + 12, ys[i]);
    ctx.setLineDash([]);
    ctx.fillStyle = t.text;
    ctx.fillText(it.name, x + 16, ys[i]);
  });

  return { X, invX, Y, plotLeft: M.left, plotRight: M.left + pw };
}

function seg(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
