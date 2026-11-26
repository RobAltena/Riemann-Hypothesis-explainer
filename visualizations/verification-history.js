// How far we've checked: the number of initial zeros of ζ shown to lie on the critical line, by year,
// on a logarithmic scale, from Riemann's own few to Platt and Trudgian's 12.4 trillion.
// Illustrates: the numerical evidence for RH, its growth, and which records were published, unpublished,
// or done in rigorous interval arithmetic. Every point carries its source (data/verification-history.json).
//
// options: {}   (used on evidence.html and history.html)
//
// Test hook: the canvas carries data-map='{"l","t","w","h","xmin","xmax","ymin","ymax"}' (y in log10 units).

import { responsiveCanvas, onThemeChange, tokens, full } from "./lib/chart.js";

const YEARS = [1850, 2030];
const LOG = [0, 14];
const LABELS = new Map([[1859, "Riemann"], [1903, "Gram"], [1953, "Turing"], [1986, "van de Lune et al."], [2021, "Platt–Trudgian"]]);

let dataPromise = null;
export function loadHistory() {
  dataPromise ??= fetch(new URL("../data/verification-history.json", import.meta.url))
    .then((r) => {
      if (!r.ok) throw new Error(`data/verification-history.json: HTTP ${r.status}`);
      return r.json();
    })
    .catch((e) => {
      dataPromise = null;
      throw e;
    });
  return dataPromise;
}

export function mount(container) {
  let data = null, loadError = null, hover = null, destroyed = false, geo = null;

  const legend = document.createElement("div");
  legend.className = "viz-legend";
  const readout = document.createElement("p");
  readout.className = "viz-readout";
  readout.setAttribute("aria-live", "polite");
  const chart = responsiveCanvas(container, { height: 320, onResize: () => draw() });
  container.append(legend, readout);
  legend.append(key("filled", "published"), key("hollow", "unpublished or preprint"), key("diamond", "rigorous interval arithmetic"));

  function key(shape, text) {
    const s = document.createElement("span");
    const c = document.createElement("canvas");
    c.width = c.height = 14;
    c.style.width = c.style.height = "14px";
    c.style.verticalAlign = "middle";
    c.style.display = "inline-block"; // .viz canvas is display: block site-wide
    c.style.marginRight = "0.35rem";
    c.dataset.shape = shape;
    s.append(c, text);
    return s;
  }

  function marker(ctx, x, y, kind, color, bg, r = 5) {
    ctx.lineWidth = 1.75;
    ctx.strokeStyle = color;
    ctx.fillStyle = kind === "unpublished" ? bg : color;
    ctx.beginPath();
    if (kind === "interval") {
      ctx.moveTo(x, y - r - 2); ctx.lineTo(x + r + 2, y); ctx.lineTo(x, y + r + 2); ctx.lineTo(x - r - 2, y); ctx.closePath();
    } else {
      ctx.arc(x, y, r, 0, 2 * Math.PI);
    }
    ctx.fill();
    ctx.stroke();
  }

  function draw() {
    if (!chart.width) return;
    const { ctx, width: W, height: H } = chart;
    const tk = tokens();
    const pad = { l: 46, r: 14, t: 12, b: 26 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const toX = (y) => pad.l + ((y - YEARS[0]) / (YEARS[1] - YEARS[0])) * pw;
    const toY = (n) => pad.t + ((LOG[1] - Math.log10(n)) / (LOG[1] - LOG[0])) * ph;
    geo = { toX, toY };
    chart.canvas.dataset.map = JSON.stringify({ l: pad.l, t: pad.t, w: pw, h: ph, xmin: YEARS[0], xmax: YEARS[1], ymin: LOG[0], ymax: LOG[1] });
    ctx.clearRect(0, 0, W, H);
    ctx.font = tk.font;
    ctx.lineWidth = 1;
    ctx.fillStyle = tk.muted;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let e = LOG[0]; e <= LOG[1]; e += 2) {
      ctx.strokeStyle = tk.border;
      ctx.beginPath(); ctx.moveTo(pad.l, toY(10 ** e)); ctx.lineTo(pad.l + pw, toY(10 ** e)); ctx.stroke();
      ctx.fillText(e === 0 ? "1" : e <= 4 ? full(10 ** e) : `10${sup(e)}`, pad.l - 5, toY(10 ** e));
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const step = pw < 320 ? 50 : 25;
    for (let y = Math.ceil(YEARS[0] / step) * step; y <= YEARS[1]; y += step) {
      ctx.strokeStyle = tk.border;
      ctx.beginPath(); ctx.moveTo(toX(y), pad.t); ctx.lineTo(toX(y), pad.t + ph); ctx.stroke();
      ctx.fillText(String(y), toX(y), pad.t + ph + 6);
    }
    if (!data) {
      renderReadout();
      return;
    }
    const entries = data.entries;
    // record line: the best count so far, as a staircase in time
    ctx.strokeStyle = tk.series[0];
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let best = 0;
    for (const e of entries) {
      if (e.zeros <= best) continue;
      if (best) ctx.lineTo(toX(e.year), toY(best));
      else ctx.moveTo(toX(e.year), toY(e.zeros));
      ctx.lineTo(toX(e.year), toY(e.zeros));
      best = e.zeros;
    }
    ctx.lineTo(toX(YEARS[1]), toY(best));
    ctx.stroke();
    ctx.globalAlpha = 1;
    for (const e of entries) marker(ctx, toX(e.year), toY(e.zeros), e.kind, e.kind === "interval" ? tk.series[1] : tk.series[0], tk.bg);
    if (hover !== null) {
      const e = entries[hover];
      ctx.strokeStyle = tk.text;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(toX(e.year), toY(e.zeros), 10, 0, 2 * Math.PI);
      ctx.stroke();
    }
    // a few direct labels
    ctx.fillStyle = tk.text;
    ctx.textBaseline = "middle";
    for (const e of entries) {
      if (!LABELS.has(e.year)) continue;
      const short = LABELS.get(e.year);
      const right = toX(e.year) < W - 110;
      ctx.textAlign = right ? "left" : "right";
      ctx.fillText(`${short} ${e.approx ? "c. " : ""}${e.year}`, toX(e.year) + (right ? 9 : -9), toY(e.zeros) - (e.year === 2021 ? 12 : 0));
    }
    renderReadout();
    chart.canvas.setAttribute("aria-label",
      `Log-scale chart of how many initial zeros of the zeta function had been verified on the critical line, by year, from ${entries[0].zeros} (Riemann, about ${entries[0].year}) to ${full(entries.at(-1).zeros)} (${entries.at(-1).who}, ${entries.at(-1).year}). ${entries.length} records.`);
  }

  function drawKeys() {
    const tk = tokens();
    for (const c of legend.querySelectorAll("canvas")) {
      const kctx = c.getContext("2d");
      kctx.clearRect(0, 0, 14, 14);
      const kind = { filled: "published", hollow: "unpublished", diamond: "interval" }[c.dataset.shape];
      marker(kctx, 7, 7, kind, kind === "interval" ? tk.series[1] : tk.series[0], tk.bg, 4);
    }
  }

  function renderReadout() {
    if (loadError) { readout.textContent = `The verification history could not be loaded (${loadError}).`; return; }
    if (!data) { readout.textContent = "Loading the verification history…"; return; }
    if (hover === null) {
      const last = data.entries.at(-1);
      readout.textContent = `From ${data.entries[0].zeros} zeros (Riemann, c. ${data.entries[0].year}) to ${full(last.zeros)} (${last.who}, ${last.year}): every zero checked so far lies on the critical line. Point at a record for its details and source.`;
      return;
    }
    const e = data.entries[hover];
    readout.textContent = `${e.approx ? "c. " : ""}${e.year}, ${e.who}: the first ${full(e.zeros)} zeros (${data.kinds[e.kind]}${e.note ? `; ${e.note}` : ""}). Source: ${e.source}.`;
  }

  chart.canvas.addEventListener("pointermove", (ev) => {
    if (!geo || !data) return;
    const r = chart.canvas.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    let bestI = null, bestD = 16;
    data.entries.forEach((e, i) => {
      const d = Math.hypot(x - geo.toX(e.year), y - geo.toY(e.zeros));
      if (d < bestD) { bestD = d; bestI = i; }
    });
    if (bestI !== hover) { hover = bestI; draw(); }
  });
  chart.canvas.addEventListener("pointerleave", () => { if (hover !== null) { hover = null; draw(); } });
  const stopTheme = onThemeChange(() => { draw(); drawKeys(); });

  draw();
  drawKeys();
  loadHistory().then(
    (d) => { if (!destroyed) { data = d; draw(); } },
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

const sup = (n) => String(n).replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]);
