// Robin's inequality: for each n, the ratio σ(n) / (n ln ln n) (σ = sum of divisors) as a dot, against
// the horizontal line e^γ ≈ 1.781. Logarithmic n axis.
// Illustrates: 26 numbers from 3 to 5040 rise above the line; after 5040 none does in the plotted range,
// although the highest dots creep slowly towards it. RH ⇔ no n > 5040 ever reaches the line (Robin 1984).
//
// options: { nMax: 10000 | 100000 | 1000000, n: 5040 }   (n = where the readout looks)
//
// Test hook: the canvas carries data-map='{"l","t","w","h","xmin","xmax","ymin","ymax"}' (x in log10 n).
// The scan itself is js/math/criteria.js, tested in tests/why-it-matters.test.mjs.

import { sigmaTable, factorize } from "../js/math/primes.js";
import { E_GAMMA, ROBIN_LAST, robinRatio, robinScan } from "../js/math/criteria.js";
import { responsiveCanvas, onThemeChange, tokens, full, compact } from "./lib/chart.js";

const N_MAXES = [10000, 100000, 1000000];
const BUTTON_LABELS = ["n up to 10,000", "n up to 100,000", "n up to 1 million"];
const N_MIN = 3;
const Y = [0.4, 2.3];

let cache = null; // { nMax, sig, ratio, scan }
function data(nMax) {
  if (cache && cache.nMax >= nMax) return cache;
  const sig = sigmaTable(nMax);
  const ratio = new Float64Array(nMax + 1);
  for (let n = N_MIN; n <= nMax; n++) ratio[n] = robinRatio(n, sig[n]);
  cache = { nMax, sig, ratio };
  return cache;
}

export function mount(container, options = {}) {
  let nMax = N_MAXES.includes(options.nMax) ? options.nMax : 100000;
  let lookN = clampN(Number(options.n) || ROBIN_LAST);
  let hoverN = null, geo = null, bins = null, scan = null;

  // ---- DOM
  const controls = document.createElement("div");
  controls.className = "viz-controls";
  const nButtons = N_MAXES.map((v, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = BUTTON_LABELS[i];
    b.addEventListener("click", () => { nMax = v; lookN = clampN(lookN); nInput.value = String(lookN); schedule(); });
    return b;
  });
  const nInput = Object.assign(document.createElement("input"), { type: "number", min: String(N_MIN), step: "1" });
  const nLabel = document.createElement("label");
  nLabel.append("look at n =", nInput);
  controls.append(...nButtons, nLabel);
  const legend = document.createElement("div");
  legend.className = "viz-legend";
  const summary = document.createElement("p");
  summary.className = "viz-readout";
  const readout = document.createElement("p");
  readout.className = "viz-readout";
  readout.setAttribute("aria-live", "polite");
  container.append(controls);
  const chart = responsiveCanvas(container, { height: 320, onResize: () => schedule() });
  container.append(legend, summary, readout);

  function clampN(n) {
    return Math.min(nMax, Math.max(N_MIN, Math.round(n)));
  }

  const pad = { l: 44, r: 14, t: 14, b: 26 };
  const lmin = Math.log10(N_MIN);

  // ---- bin every n into a pixel cell (one dot per occupied cell; a million fillRects would be slow)
  function compute() {
    const { sig, ratio } = data(nMax);
    scan = robinScan(nMax, sig);
    const W = chart.width, H = chart.height;
    const pw = Math.max(40, Math.floor(W - pad.l - pad.r)), ph = H - pad.t - pad.b;
    const lmax = Math.log10(nMax);
    const occupied = new Uint8Array(pw * ph);
    for (let n = N_MIN; n <= nMax; n++) {
      const r = ratio[n];
      if (r >= E_GAMMA || r > Y[1] || r < Y[0]) continue; // drawn separately (or off the chart)
      const c = Math.min(pw - 1, Math.floor(((Math.log10(n) - lmin) / (lmax - lmin)) * pw));
      const row = Math.min(ph - 1, Math.floor(((Y[1] - r) / (Y[1] - Y[0])) * ph));
      occupied[row * pw + c] = 1;
    }
    bins = { pw, ph, occupied };
  }

  function draw() {
    if (!chart.width || !bins) return;
    const { ctx, width: W, height: H } = chart;
    const tk = tokens();
    const { pw, ph } = bins;
    const { sig, ratio } = data(nMax);
    const lmax = Math.log10(nMax);
    const toX = (n) => pad.l + ((Math.log10(n) - lmin) / (lmax - lmin)) * pw;
    const toY = (r) => pad.t + ((Y[1] - r) / (Y[1] - Y[0])) * ph;
    geo = { pw, lmax };
    chart.canvas.dataset.map = JSON.stringify({ l: pad.l, t: pad.t, w: pw, h: ph, xmin: lmin, xmax: lmax, ymin: Y[0], ymax: Y[1] });
    ctx.clearRect(0, 0, W, H);
    ctx.font = tk.font;
    ctx.lineWidth = 1;

    // grid: y every 0.2, x at powers of ten
    ctx.fillStyle = tk.muted;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = tk.border;
    ctx.globalAlpha = 0.6;
    for (let v = 0.6; v <= Y[1] + 1e-9; v += 0.4) {
      const y = Math.round(toY(v)) + 0.5;
      line(ctx, pad.l, y, pad.l + pw, y);
    }
    ctx.globalAlpha = 1;
    for (let v = 0.6; v <= Y[1] + 1e-9; v += 0.4) ctx.fillText(v.toFixed(1), pad.l - 6, toY(v));
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let k = 1; 10 ** k <= nMax; k++) {
      const x = Math.round(toX(10 ** k)) + 0.5;
      ctx.globalAlpha = 0.6;
      line(ctx, x, pad.t, x, pad.t + ph);
      ctx.globalAlpha = 1;
      ctx.fillText(compact(10 ** k), x, pad.t + ph + 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillText("n (log scale) →", pad.l + pw - 2, pad.t + 2); // top right is empty: large n never get that high

    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.l - 4, pad.t - 4, pw + 8, ph + 8);
    ctx.clip();
    // every n that keeps the inequality: one small dot per occupied cell
    ctx.fillStyle = tk.series[0];
    ctx.globalAlpha = 0.55;
    const { occupied } = bins;
    for (let row = 0; row < ph; row++) {
      for (let c = 0; c < pw; c++) if (occupied[row * pw + c]) ctx.fillRect(pad.l + c, pad.t + row, 1.5, 1.5);
    }
    ctx.globalAlpha = 1;
    // n = 5040, the last violation
    const x5040 = toX(ROBIN_LAST);
    ctx.strokeStyle = tk.muted;
    ctx.setLineDash([2, 3]);
    line(ctx, x5040, pad.t, x5040, pad.t + ph);
    ctx.setLineDash([]);
    // the line e^γ
    const yLine = toY(E_GAMMA);
    ctx.strokeStyle = tk.text;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    line(ctx, pad.l, yLine, pad.l + pw, yLine);
    ctx.setLineDash([]);
    // the violations, large; the ones above the chart as triangles at the top edge
    ctx.fillStyle = tk.series[1];
    for (const n of scan.violations) {
      const X = toX(n), r = ratio[n];
      ctx.beginPath();
      if (r > Y[1]) {
        ctx.moveTo(X, pad.t - 3); ctx.lineTo(X - 4, pad.t + 4); ctx.lineTo(X + 4, pad.t + 4);
      } else {
        ctx.arc(X, toY(r), 3.5, 0, 2 * Math.PI);
      }
      ctx.fill();
    }
    // the closest approach above 5040: a ring
    if (scan.closest) {
      ctx.strokeStyle = tk.series[2];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(toX(scan.closest.n), toY(scan.closest.ratio), 6, 0, 2 * Math.PI);
      ctx.stroke();
    }
    // where the readout looks
    const at = hoverN ?? lookN;
    ctx.strokeStyle = tk.text;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    line(ctx, toX(at), pad.t, toX(at), pad.t + ph);
    ctx.setLineDash([]);
    ctx.restore();
    // labels
    ctx.fillStyle = tk.text;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText("e^γ ≈ 1.781", pad.l + pw - 4, yLine - 3); // right end: nothing above the line there
    ctx.fillStyle = tk.muted;
    ctx.textBaseline = "top";
    ctx.fillText("5040", x5040 + 4, pad.t + ph - 16);

    legend.replaceChildren(
      dot(0, "σ(n)/(n ln ln n), one dot per n"),
      dot(1, "breaks Robin's inequality"),
      ring(scan.closest ? `closest after 5040 (n = ${full(scan.closest.n)})` : "closest after 5040"),
      lineKey("the line e^γ"),
    );
    const v = scan.violations;
    const above = v.filter((n) => n > ROBIN_LAST);
    summary.textContent =
      `For 3 ≤ n ≤ ${full(nMax)}: ${v.length} numbers break the inequality, the largest being ${full(Math.max(...v))}. ` +
      (above.length ? `Above 5040: ${above.join(", ")}.` : `Above 5040, none does`) +
      (scan.closest && !above.length ? `; the closest is n = ${full(scan.closest.n)}, with ratio ${scan.closest.ratio.toFixed(4)} against e^γ = ${E_GAMMA.toFixed(4)}.` : "");
    renderReadout(at, sig, ratio);
    chart.canvas.setAttribute("aria-label", `Dot plot of σ(n)/(n ln ln n) for n from 3 to ${full(nMax)} on a logarithmic axis, against the line e^γ ≈ 1.781. ${summary.textContent}`);
  }

  function renderReadout(n, sig, ratio) {
    const r = ratio[n];
    const f = factorize(n).map(([p, e]) => (e > 1 ? `${p}${sup(e)}` : String(p))).join("·");
    const verdict = r >= E_GAMMA ? "≥ e^γ: this n breaks the inequality" : "< e^γ: the inequality holds";
    readout.textContent = `n = ${full(n)}${f === String(n) ? " (prime)" : ` = ${f}`}: σ(n) = ${full(sig[n])}, ` +
      `ln ln n = ${Math.log(Math.log(n)).toFixed(4)}, σ(n)/(n ln ln n) = ${r.toFixed(4)} ${verdict}.`;
  }

  function dot(i, text) {
    const s = document.createElement("span");
    const k = document.createElement("span");
    Object.assign(k.style, { display: "inline-block", width: "0.6rem", height: "0.6rem", borderRadius: "50%", marginRight: "0.4rem", background: `var(--series-${i + 1})`, verticalAlign: "middle" });
    s.append(k, text);
    return s;
  }
  function ring(text) {
    const s = dot(2, text);
    Object.assign(s.firstChild.style, { background: "transparent", border: "2px solid var(--series-3)" });
    return s;
  }
  function lineKey(text) {
    const s = document.createElement("span");
    const k = document.createElement("span");
    k.className = "key dashed";
    k.style.borderTopColor = "var(--text)";
    s.append(k, text);
    return s;
  }

  // ---- controls
  let frame = 0;
  function syncControls() {
    nButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(N_MAXES[i] === nMax)));
    nInput.max = String(nMax);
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
  nInput.addEventListener("change", () => {
    const v = Number(nInput.value);
    if (!Number.isFinite(v)) return;
    lookN = clampN(v);
    nInput.value = String(lookN);
    draw();
  });
  chart.canvas.addEventListener("pointermove", (e) => {
    if (!geo) return;
    const px = e.clientX - chart.canvas.getBoundingClientRect().left;
    const n = Math.round(10 ** (lmin + ((px - pad.l) / geo.pw) * (geo.lmax - lmin)));
    hoverN = n >= N_MIN && n <= nMax ? n : null;
    draw();
  });
  chart.canvas.addEventListener("pointerleave", () => { hoverN = null; draw(); });
  const stopTheme = onThemeChange(() => draw());

  nInput.value = String(lookN);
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

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sup = (e) => String(e).split("").map((d) => SUP[d]).join("");

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
