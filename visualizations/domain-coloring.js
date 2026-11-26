// Domain colouring: every point z of the plane is painted with the colour of f(z), using the site
// convention in lib/domain-color.js (hue = angle of f(z), brightness = size of f(z)).
// Illustrates: how to read a picture of a complex function. Zeros are black points with every colour
// around them (once round per simple zero, twice for a double zero); poles are white points where
// the colours go round the other way. On continuation.html it shows ζ(s) itself.
//
// options: { fn: "z2-1", functions: ["z", "z2", "z2-1", "inv", "mobius"], brightness: true }
//   fn         the function shown first
//   functions  which functions get a button (in this order); with one function there are no buttons
//   brightness false starts in colour-only mode (a "phase portrait": angle only, no brightness);
//              a checkbox switches between the two
//
// Each function has its own window (centre, minimum spans, maximum canvas height). The canvas keeps
// equal scales on both axes, so the shown window can be larger than the minimum in one direction.
// Expensive functions (ζ) are rendered progressively: a coarse pass, then a finer one, a time-sliced
// chunk per animation frame.
//
// Test hooks on the image canvas: data-window="xmin xmax ymin ymax" (plane coordinates of its
// edges) and data-rendered="true" once the final pass has finished.

import { c, add, sub, mul, div, abs, arg, format } from "../js/math/complex.js";
import { zeta } from "../js/math/zeta.js";
import { tokens, onThemeChange, niceTicks } from "./lib/chart.js";
import { colorFor } from "./lib/domain-color.js";

const ONE = c(1);
const SMALL = { cx: 0, cy: 0, spanX: 5, spanY: 0, maxH: 440 }; // −2.5 … 2.5, height from the width
export const FUNCTIONS = {
  z: {
    label: "z",
    f: (z) => z,
    view: SMALL,
    about: "f(z) = z: one zero, at 0. Going once round it counterclockwise, the colours run once through red, yellow, green, cyan, blue, magenta.",
  },
  z2: {
    label: "z²",
    f: (z) => mul(z, z),
    view: SMALL,
    about: "f(z) = z²: a double zero at 0. Squaring doubles every angle, so the colours run round twice.",
  },
  "z2-1": {
    label: "z² − 1",
    f: (z) => sub(mul(z, z), ONE),
    view: SMALL,
    about: "f(z) = z² − 1: two zeros, at z = 1 and z = −1. Each is a black point with every colour once around it, in the same order.",
  },
  inv: {
    label: "1/z",
    f: (z) => div(ONE, z),
    view: SMALL,
    about: "f(z) = 1/z: no zeros, and a pole at 0. It is a white point, and the colours run round it in the reverse order.",
  },
  mobius: {
    label: "(z − 1)/(z + 1)",
    f: (z) => div(sub(z, ONE), add(z, ONE)),
    view: SMALL,
    about: "f(z) = (z − 1)/(z + 1): a zero at 1 (black, colours one way) and a pole at −1 (white, colours the other way).",
  },
  zeta: {
    label: "ζ(s)",
    name: "ζ",
    variable: "s",
    f: zeta,
    heavy: true,
    view: { cx: -4, cy: 0, spanX: 20, spanY: 34, maxH: 600 },
    guides: [{ re: 0.5, label: "Re(s) = ½" }],
    about: "ζ(s): the pole is at s = 1 (white when size is shown as brightness); the trivial zeros at −2, −4, −6, … lie on the negative real axis, in a dark band where ζ is small (untick brightness to see each one's ring of colours); the first non-trivial zeros are at ½ ± 14.13i, on the dashed line.",
  },
};
const DEFAULT_LIST = ["z", "z2", "z2-1", "inv", "mobius"];
const FRAME_BUDGET_MS = 12;

export function mount(container, options = {}) {
  const list = (options.functions ?? DEFAULT_LIST).filter((id) => id in FUNCTIONS);
  if (!list.length) list.push(...DEFAULT_LIST);
  let current = list.includes(options.fn) ? options.fn : list.includes("z2-1") ? "z2-1" : list[0];
  let hover = null;
  const fnOf = () => FUNCTIONS[current];
  const v = () => fnOf().variable ?? "z";
  const name = () => fnOf().name ?? "f";

  // ---- DOM
  const controls = document.createElement("div");
  controls.className = "viz-controls";
  controls.append("f(z) =");
  const buttons = list.map((id) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = FUNCTIONS[id].label;
    b.dataset.fn = id;
    b.addEventListener("click", () => setFn(id));
    return b;
  });
  controls.append(...buttons);
  let bright = options.brightness ?? true;
  const toggleRow = document.createElement("div");
  toggleRow.className = "viz-controls";
  const toggle = Object.assign(document.createElement("input"), { type: "checkbox", checked: bright });
  toggle.className = "dc-brightness";
  const toggleLabel = document.createElement("label");
  toggleLabel.append(toggle, "Show size as brightness (untick for colour only)");
  toggleRow.append(toggleLabel);
  toggle.addEventListener("change", () => {
    bright = toggle.checked;
    legend.setBright(bright);
    renderImage();
  });

  const wrap = document.createElement("div");
  wrap.style.position = "relative";
  const image = document.createElement("canvas");
  image.setAttribute("role", "img");
  image.className = "dc-image";
  const overlay = document.createElement("canvas");
  overlay.setAttribute("aria-hidden", "true");
  for (const cv of [image, overlay]) {
    cv.style.width = "100%";
    cv.style.display = "block";
  }
  Object.assign(overlay.style, { position: "absolute", left: "0", top: "0", touchAction: "none" });
  wrap.append(image, overlay);

  const legend = buildLegend();
  const readout = document.createElement("p");
  readout.className = "viz-readout";
  readout.setAttribute("aria-live", "polite");
  if (list.length > 1) container.append(controls);
  container.append(toggleRow, wrap, legend.el, readout);
  legend.setBright(bright);

  // ---- geometry: equal scales on both axes, covering at least the function's minimum window
  let W = 0, H = 0, fittedFor = null, view = null;
  function fit() {
    const w = Math.max(1, Math.floor(wrap.clientWidth));
    if (w === W && fittedFor === current) return false;
    W = w;
    fittedFor = current;
    const { cx, cy, spanX, spanY, maxH } = fnOf().view;
    const wanted = spanY ? (w * spanY) / spanX : w * 0.8;
    H = Math.round(Math.min(maxH, Math.max(240, wanted)));
    const dpr = window.devicePixelRatio || 1;
    for (const cv of [image, overlay]) {
      cv.style.height = `${H}px`;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    }
    const scale = Math.min(W / spanX, spanY ? H / spanY : Infinity); // px per unit
    const hx = W / scale / 2, hy = H / scale / 2;
    view = { xmin: cx - hx, xmax: cx + hx, ymin: cy - hy, ymax: cy + hy };
    image.dataset.window = `${view.xmin} ${view.xmax} ${view.ymin} ${view.ymax}`;
    return true;
  }
  const toX = (re) => ((re - view.xmin) / (view.xmax - view.xmin)) * W;
  const toY = (im) => ((view.ymax - im) / (view.ymax - view.ymin)) * H;
  const fromPx = (x, y) => c(view.xmin + (x / W) * (view.xmax - view.xmin), view.ymax - (y / H) * (view.ymax - view.ymin));

  // ---- image: one pass per block size, time-sliced across animation frames
  let job = 0;
  function renderImage() {
    cancelAnimationFrame(job);
    job = 0;
    delete image.dataset.rendered;
    const ctx = image.getContext("2d");
    const pw = image.width, ph = image.height;
    const { f, heavy } = fnOf();
    const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
    const passes = heavy ? [8 * dpr, 2 * dpr] : [1];
    const img = ctx.createImageData(pw, ph);
    const dx = (view.xmax - view.xmin) / pw, dy = (view.ymax - view.ymin) / ph;
    let p = 0, row = 0;
    const step = () => {
      const t0 = performance.now();
      while (p < passes.length) {
        const b = passes[p];
        for (; row < ph; row += b) {
          const im = view.ymax - (row + b / 2) * dy;
          for (let i = 0; i < pw; i += b) {
            const w = f(c(view.xmin + (i + b / 2) * dx, im));
            const [r, g, bl] = colorFor(w.re, w.im, !bright);
            for (let jj = row; jj < Math.min(ph, row + b); jj++) {
              for (let ii = i, k = 4 * (jj * pw + i); ii < Math.min(pw, i + b); ii++) {
                img.data[k++] = r;
                img.data[k++] = g;
                img.data[k++] = bl;
                img.data[k++] = 255;
              }
            }
          }
          if (heavy && performance.now() - t0 > FRAME_BUDGET_MS) {
            row += b;
            ctx.putImageData(img, 0, 0);
            job = requestAnimationFrame(step);
            return;
          }
        }
        p++;
        row = 0;
        ctx.putImageData(img, 0, 0);
      }
      job = 0;
      image.dataset.rendered = "true";
    };
    step();
    image.setAttribute("aria-label", `Domain colouring of ${fnOf().about}`);
  }

  function renderOverlay() {
    const t = tokens();
    const dpr = window.devicePixelRatio || 1;
    const ctx = overlay.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // Lines: light with a dark halo, readable over any colour.
    const line = (x1, y1, x2, y2, dash = []) => {
      ctx.setLineDash(dash);
      for (const [style, width] of [["rgba(0,0,0,0.45)", 3], ["rgba(255,255,255,0.85)", 1]]) {
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    };
    ctx.font = t.font;
    ctx.lineJoin = "round";
    const label = (text, x, y, align = "left", base = "top") => {
      ctx.textAlign = align;
      ctx.textBaseline = base;
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(0,0,0,0.7)";
      ctx.strokeText(text, x, y);
      ctx.fillStyle = "#fff";
      ctx.fillText(text, x, y);
    };
    const x0 = toX(0), y0 = toY(0);
    line(0, y0, W, y0);
    line(x0, 0, x0, H);
    for (const g of fnOf().guides ?? []) {
      line(toX(g.re), 0, toX(g.re), H, [5, 4]);
      label(g.label, toX(g.re) + 5, 4);
    }
    const minus = (n) => (n < 0 ? `−${-n}` : String(n));
    for (const n of niceTicks(view.xmin, view.xmax, Math.max(3, Math.round(W / 60)))) {
      if (n === 0) continue;
      line(toX(n), y0 - 4, toX(n), y0 + 4);
      label(minus(n), toX(n), y0 + 6, "center");
    }
    for (const n of niceTicks(view.ymin, view.ymax, Math.max(3, Math.round(H / 55)))) {
      if (n === 0) continue;
      line(x0 - 4, toY(n), x0 + 4, toY(n));
      label(n === 1 ? "i" : n === -1 ? "−i" : `${minus(n)}i`, x0 + 7, toY(n), "left", "middle");
    }
    label("0", x0 + 5, y0 + 6);
    if (hover) {
      const hx = toX(hover.re), hy = toY(hover.im);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(0,0,0,0.7)";
      ctx.beginPath();
      ctx.arc(hx, hy, 6, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
    }
  }

  function renderReadout() {
    if (!hover) {
      readout.textContent = `${fnOf().about} Point at the picture to read off ${v()} and ${name()}(${v()}).`;
      return;
    }
    const w = fnOf().f(hover);
    const size = abs(w);
    const lhs = `${v()} = ${format(hover, 2)}`;
    if (!Number.isFinite(size)) {
      readout.textContent = `${lhs}: ${name()}(${v()}) is infinite here (a pole).`;
      return;
    }
    const deg = (arg(w) * 180) / Math.PI;
    readout.textContent =
      `${lhs}  →  ${name()}(${v()}) = ${format(w, 3)}  ·  size ${size.toFixed(3)}` +
      (size > 1e-12 ? `  ·  angle ${deg.toFixed(0)}°` : "");
  }

  function drawAll(force = false) {
    if (!fit() && !force) return;
    if (!W || !view) return;
    renderImage();
    renderOverlay();
    renderReadout();
    legend.draw(name());
  }

  function setFn(id) {
    current = id;
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.fn === id)));
    drawAll(true);
  }

  // ---- interaction
  overlay.addEventListener("pointermove", (e) => {
    if (!view) return;
    const r = overlay.getBoundingClientRect();
    hover = fromPx(e.clientX - r.left, e.clientY - r.top);
    renderOverlay();
    renderReadout();
  });
  overlay.addEventListener("pointerleave", () => {
    hover = null;
    renderOverlay();
    renderReadout();
  });
  const ro = new ResizeObserver(() => drawAll());
  ro.observe(wrap);
  const stopTheme = onThemeChange(() => {
    renderOverlay();
    legend.draw(name());
  });

  setFn(current);

  return {
    destroy() {
      cancelAnimationFrame(job);
      ro.disconnect();
      stopTheme();
      container.replaceChildren();
    },
  };
}

/** Colour key: a ring for the angle and a bar for the size, drawn with the same colorFor as the image. */
function buildLegend() {
  const el = document.createElement("div");
  el.className = "viz-legend dc-legend";
  Object.assign(el.style, { alignItems: "center", gap: "0.75rem 1.5rem" });

  const ringBox = document.createElement("div");
  Object.assign(ringBox.style, { display: "flex", alignItems: "center", gap: "0.6rem" });
  const RING = 76;
  const ring = document.createElement("canvas");
  ring.className = "dc-ring";
  ring.style.width = ring.style.height = `${RING}px`;
  ring.setAttribute("role", "img");
  const ringText = document.createElement("span");
  ringBox.append(ring, ringText);

  const barBox = document.createElement("div");
  Object.assign(barBox.style, { display: "flex", flexDirection: "column", gap: "0.2rem", minWidth: "10rem" });
  const barTitle = document.createElement("span");
  const bar = document.createElement("canvas");
  bar.className = "dc-bar";
  Object.assign(bar.style, { width: "10rem", height: "14px" });
  bar.setAttribute("role", "img");
  const barLabels = document.createElement("span");
  Object.assign(barLabels.style, { display: "flex", justifyContent: "space-between", width: "10rem" });
  for (const text of ["0 (black)", "1", "huge (white)"]) {
    const s = document.createElement("span");
    s.textContent = text;
    barLabels.append(s);
  }
  barBox.append(barTitle, bar, barLabels);
  el.append(ringBox, barBox);

  function draw(fname = "f") {
    const val = fname === "f" ? "f(z)" : `${fname}(s)`;
    ringText.replaceChildren(`Colour = angle of ${val}:`, document.createElement("br"), "red → positive real,",
      document.createElement("br"), "yellow-green → positive imaginary,", document.createElement("br"),
      "cyan → negative real,", document.createElement("br"), "violet → negative imaginary");
    ring.setAttribute("aria-label", `Colour ring: the colour shows the angle of ${val}. Red: positive real; yellow-green: positive imaginary; cyan: negative real; violet: negative imaginary.`);
    barTitle.textContent = `Brightness = size |${val}|:`;
    bar.setAttribute("aria-label", `Brightness bar: black where ${val} is 0, full colour where its size is 1, white where it is very large.`);
    const dpr = window.devicePixelRatio || 1;
    // Ring: |w| = 1 all round, angle = direction from the centre (up = positive imaginary).
    const n = Math.round(RING * dpr);
    ring.width = ring.height = n;
    const rctx = ring.getContext("2d");
    const img = rctx.createImageData(n, n);
    const R = n / 2, inner = R * 0.55;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = i + 0.5 - R, y = R - (j + 0.5);
        const d = Math.hypot(x, y);
        if (d > R - 0.5 || d < inner) continue;
        const [r, g, b] = colorFor(x / d, y / d);
        const k = 4 * (j * n + i);
        img.data[k] = r;
        img.data[k + 1] = g;
        img.data[k + 2] = b;
        img.data[k + 3] = 255;
      }
    }
    rctx.putImageData(img, 0, 0);
    // Bar: positive real values, x ∈ [0, 1) mapped to size tan(πx/2), so the middle is size 1.
    const bw = Math.max(1, Math.round(bar.clientWidth * dpr)) || 160, bh = Math.round(14 * dpr);
    bar.width = bw;
    bar.height = bh;
    const bctx = bar.getContext("2d");
    for (let i = 0; i < bw; i++) {
      const m = Math.tan((Math.PI / 2) * ((i + 0.5) / bw));
      const [r, g, b] = colorFor(m, 0);
      bctx.fillStyle = `rgb(${r},${g},${b})`;
      bctx.fillRect(i, 0, 1, bh);
    }
  }
  const setBright = (on) => {
    barBox.style.display = on ? "flex" : "none";
  };
  return { el, draw, setBright };
}
