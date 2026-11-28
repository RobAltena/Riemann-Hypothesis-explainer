// Grid warp: the companion to domain colouring (complex.html on simple functions, continuation.html
// on ζ for Re(s) > 1). A grid of vertical lines (Re fixed) and horizontal
// lines (Im fixed) is drawn in the input plane, then animated to its image under f. Frame λ draws
// each point at (1 − λ)·z + λ·f(z): λ = 0 is the grid itself, λ = 1 is its true image. The in-between
// frames are only a straight-line blend to let the eye follow each line; they are not a
// mathematical object. Zeros are marked with dots (they slide to 0), poles with crosses (they fade:
// their image is at infinity). For ζ the grid covers only part of the half-plane Re(s) > 1, where
// the series Σ n^(−s) converges.
//
// options: { fn: "z2-1", functions: ["z", "z2", "z2-1", "inv", "mobius"], sigmaMin: 1.5, tMax: 10,
//            lambda: 0, duration: 3000 }
//   sigmaMin, tMax  only used by ζ (left edge of the grid, and its half-height)
//
// Test hooks on the canvas: data-lambda (current blend, 0…1), data-fn, and data-ready="true" once
// the samples are computed.

import { c, add, sub, mul, div, abs, format } from "../js/math/complex.js";
import { zeta } from "../js/math/zeta.js";
import { tokens, onThemeChange, niceTicks } from "./lib/chart.js";

const ONE = c(1);
const range = (a, b, step) => {
  const out = [];
  for (let x = a; x <= b + 1e-9; x += step) out.push(+x.toFixed(6));
  return out;
};
// Square grid on −2.5…2.5. Functions with a pole use lines offset by ¼ so no line runs through it.
const SQUARE = () => {
  const v = range(-2.5, 2.5, 0.5);
  return { xs: v, ys: v, xRange: [-2.5, 2.5], yRange: [-2.5, 2.5] };
};
const OFFSET = () => {
  const v = range(-2.25, 2.25, 0.5);
  return { xs: v, ys: v, xRange: [-2.5, 2.5], yRange: [-2.5, 2.5] };
};
const axes = (kind, value) => value === 0;
const SIGMA_MINS = [1.1, 1.25, 1.5, 2];
const T_MAXES = [5, 10, 20];
const SIGMA_MAX = 4;

export const FUNCTIONS = {
  z: {
    label: "z",
    f: (z) => z,
    grid: SQUARE,
    zeros: [c(0)],
    special: axes,
    specialLabel: "the two axes",
    about: "f(z) = z moves nothing: the grid is its own image. Keep it in mind as the baseline for the others.",
  },
  z2: {
    label: "z²",
    f: (z) => mul(z, z),
    grid: SQUARE,
    zeros: [c(0)],
    special: axes,
    specialLabel: "the two axes",
    about: "f(z) = z²: (x + iy)² = x² − y² + 2ixy, so each vertical line becomes a parabola opening to the left and each horizontal line a parabola opening to the right. z and −z have the same square, so the lines x = a and x = −a land on the same parabola: the image covers the plane twice. Everywhere except 0 the parabolas still cross at right angles; at 0, where the derivative is 0, the right angle between the two axes doubles to a straight line.",
  },
  "z2-1": {
    label: "z² − 1",
    f: (z) => sub(mul(z, z), ONE),
    grid: SQUARE,
    zeros: [c(1), c(-1)],
    special: axes,
    specialLabel: "the two axes",
    about: "f(z) = z² − 1: the parabolas of z², shifted one step to the left. Both zeros, z = 1 and z = −1, slide to the same point, 0. The point where right angles fail is now z = 0, which goes to −1.",
  },
  inv: {
    label: "1/z",
    f: (z) => div(ONE, z),
    grid: OFFSET,
    poles: [c(0)],
    about: "f(z) = 1/z: every line that misses 0 becomes (part of) a circle through 0. Vertical lines give circles centred on the real axis, horizontal lines circles centred on the imaginary axis. Lines close to the pole at 0 become the biggest circles; the pole itself goes to infinity. No line here passes through the pole.",
  },
  mobius: {
    label: "(z − 1)/(z + 1)",
    f: (z) => div(sub(z, ONE), add(z, ONE)),
    grid: OFFSET,
    zeros: [c(1)],
    poles: [c(-1)],
    imageMarks: [{ re: 1, im: 0, label: "1 = f(∞)" }],
    about: "f(z) = (z − 1)/(z + 1) sends lines to arcs of circles. Far away, f(z) is close to 1, so if the lines went on for ever, every image circle would pass through 1. The zero at z = 1 slides to 0; the pole at z = −1 goes to infinity, and lines that pass close to it make the biggest arcs. No line here passes through the pole.",
  },
  zeta: {
    label: "ζ(s)",
    name: "ζ",
    variable: "s",
    f: zeta,
    heavy: true,
    grid: ({ sigmaMin, tMax }) => {
      const step = tMax <= 5 ? 0.5 : tMax <= 10 ? 1 : 2;
      const xs = [sigmaMin, ...range(Math.ceil(sigmaMin * 4 - 1e-9) / 4, SIGMA_MAX, 0.25).filter((x) => x - sigmaMin > 1e-9)];
      return { xs, ys: range(-tMax, tMax, step), xRange: [sigmaMin, SIGMA_MAX], yRange: [-tMax, tMax] };
    },
    special: (kind, value, { sigmaMin }) => (kind === "h" && value === 0) || (kind === "v" && value === sigmaMin),
    specialLabel: "real axis and left edge",
    imageMarks: [{ re: 1, im: 0, label: "1" }],
    settings: [
      { key: "sigmaMin", label: "Left edge σ =", values: SIGMA_MINS },
      { key: "tMax", label: "Height |t| ≤", values: T_MAXES },
    ],
    about: "ζ(s) on part of the half-plane Re(s) > 1. Far to the right ζ(s) is close to 1, so those lines shrink into small loops round 1. The image never reaches 0: there are no zeros with Re(s) > 1. The real axis lands on the real axis, to the right of 1 (ζ(2) = π²/6 ≈ 1.645). Move the left edge towards the pole at s = 1 and its image swings much further out.",
  },
};
// The extended ζ on −5 ≤ σ ≤ 3. Its first non-trivial zeros (imaginary parts, rounded to 6 places;
// data/zeros.json has them to full precision).
const FIRST_ZERO_HEIGHTS = [14.134725, 21.02204, 25.010858];
const T_FULL = [15, 30];
FUNCTIONS["zeta-full"] = {
  label: "ζ(s)",
  name: "ζ",
  variable: "s",
  f: zeta,
  heavy: true,
  grid: ({ tFull }) => ({
    xs: range(-5, 3, 0.5).filter((x) => x !== 1), // no line through the pole
    ys: range(-tFull, tFull, tFull <= 15 ? 1 : 2),
    xRange: [-5, 3],
    yRange: [-tFull, tFull],
  }),
  zeros: ({ tFull }) => [
    c(-2), c(-4),
    ...FIRST_ZERO_HEIGHTS.filter((t) => t <= tFull).flatMap((t) => [c(0.5, t), c(0.5, -t)]),
  ],
  poles: [c(1)],
  special: (kind, value) => (kind === "v" && value === 0.5) || (kind === "h" && value === 0),
  specialLabel: "critical line Re(s) = ½ and real axis",
  // The left half grows huge away from the real axis, so the end frame is fitted to the image of the
  // critical line (plus 0 and 1) and everything else is cut off at the edges.
  fitImageTo: (L) => L.special && L.kind === "v",
  imageMarks: [{ re: 1, im: 0, label: "1" }],
  settings: [{ key: "tFull", label: "Height |t| ≤", values: T_FULL }],
  about: "The extended ζ(s) on −5 ≤ Re(s) ≤ 3. Every zero slides to 0: the trivial zeros −2 and −4 on the real axis, and the first non-trivial zeros, ½ ± 14.13i, ½ ± 21.02i and ½ ± 25.01i (the last two only when the height is 30). So the image of the critical line (green) passes through 0 once for each of them; tick “Highlighted lines only” to see that clearly. On the left, away from the real axis, |ζ| grows quickly with |t| (roughly like |t| to the power ½ − σ), so those lines leave the picture, which is cut off at a fixed window. The pole at s = 1 goes to infinity, and lines passing near it make the large arcs.",
};
const DEFAULT_LIST = ["z", "z2", "z2-1", "inv", "mobius"];
const HOVER_DEFAULT = "Hover over a line to read off the point and its image.";

export function mount(container, options = {}) {
  const list = (options.functions ?? DEFAULT_LIST).filter((id) => id in FUNCTIONS);
  if (!list.length) list.push(...DEFAULT_LIST);
  let current = list.includes(options.fn) ? options.fn : list.includes("z2-1") ? "z2-1" : list[0];
  const params = {
    sigmaMin: SIGMA_MINS.includes(options.sigmaMin) ? options.sigmaMin : 1.5,
    tMax: T_MAXES.includes(options.tMax) ? options.tMax : 10,
    tFull: T_FULL.includes(options.tFull) ? options.tFull : 30,
  };
  const duration = options.duration ?? 3000;
  let lambda = 0;
  let fixedAxes = false;
  let ghost = true;
  let lines = []; // { kind: "v" | "h", value, special, pts: [{ z, w }] }
  let marks = []; // { z, w, kind: "zero" | "pole" }
  let boundsStart = null, boundsEnd = null;
  let hover = null; // { x, y } in CSS px
  let raf = 0;
  const fnOf = () => FUNCTIONS[current];
  const v = () => fnOf().variable ?? "z";
  const name = () => fnOf().name ?? "f";

  // ---- DOM
  const fnRow = document.createElement("div");
  fnRow.className = "viz-controls";
  fnRow.append("f(z) =");
  const fnButtons = list.map((id) => {
    const b = button(FUNCTIONS[id].label, () => setFn(id));
    b.dataset.fn = id;
    return b;
  });
  fnRow.append(...fnButtons);

  const playRow = document.createElement("div");
  playRow.className = "viz-controls";
  const play = button("Play ▶", () => togglePlay());
  const slider = Object.assign(document.createElement("input"), { type: "range", min: 0, max: 1000, value: 0 });
  slider.setAttribute("aria-label", "Blend from the grid (0) to its image (1)");
  slider.addEventListener("input", () => {
    stop();
    setLambda(slider.value / 1000);
  });
  const lambdaOut = document.createElement("output");
  lambdaOut.style.minWidth = "7.5em";
  playRow.append(play, slider, lambdaOut);

  const settingsRow = document.createElement("div"); // per-function settings (ζ only), filled by rebuild()
  settingsRow.className = "viz-controls";
  const viewRow = document.createElement("div");
  viewRow.className = "viz-controls";
  viewRow.append(
    checkbox("Fixed axes", fixedAxes, (x) => { fixedAxes = x; draw(); }),
    checkbox("Faint original grid", ghost, (x) => { ghost = x; draw(); }),
  );
  let specialOnly = options.specialOnly ?? false;
  const specialOnlyBox = checkbox("Highlighted lines only", specialOnly, (x) => { specialOnly = x; draw(); });
  specialOnlyBox.className = "gw-special-only";
  viewRow.append(specialOnlyBox);

  const canvas = document.createElement("canvas");
  canvas.setAttribute("role", "img");
  canvas.style.width = "100%";
  canvas.style.display = "block";
  canvas.style.touchAction = "none";
  const ctx = canvas.getContext("2d");

  const legend = document.createElement("p");
  legend.className = "viz-readout";
  const about = document.createElement("p");
  about.className = "viz-readout";
  const readout = document.createElement("p");
  readout.className = "viz-readout";
  readout.setAttribute("aria-live", "polite");
  readout.textContent = HOVER_DEFAULT;
  if (list.length > 1) container.append(fnRow);
  container.append(playRow, settingsRow, viewRow, canvas, legend, about, readout);

  function button(text, onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.addEventListener("click", onClick);
    return b;
  }
  function select(label, values, cur, onChange) {
    const l = document.createElement("label");
    const s = document.createElement("select");
    for (const x of values) s.append(new Option(String(x), String(x), false, x === cur));
    s.addEventListener("change", () => onChange(Number(s.value)));
    l.append(label + " ", s);
    return l;
  }
  function checkbox(label, checked, onChange) {
    const l = document.createElement("label");
    const b = Object.assign(document.createElement("input"), { type: "checkbox", checked });
    b.addEventListener("change", () => onChange(b.checked));
    l.append(b, " " + label);
    return l;
  }

  // ---- samples
  function rebuild() {
    const F = fnOf();
    const g = F.grid(params);
    const span = Math.max(g.xRange[1] - g.xRange[0], g.yRange[1] - g.yRange[0]);
    const step = F.heavy ? span / 1500 : span / 500;
    const special = F.special ?? (() => false);
    const segment = (kind, value, [a, b], at) => {
      const n = Math.max(2, Math.ceil((b - a) / step));
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const z = at(a + ((b - a) * i) / n);
        pts.push({ z, w: F.f(z) });
      }
      return { kind, value, special: special(kind, value, params), pts };
    };
    lines = [
      ...g.xs.map((x) => segment("v", x, g.yRange, (y) => c(x, y))),
      ...g.ys.map((y) => segment("h", y, g.xRange, (x) => c(x, y))),
    ];
    const zeros = typeof F.zeros === "function" ? F.zeros(params) : F.zeros ?? [];
    marks = [
      ...zeros.map((z) => ({ z, w: c(0), kind: "zero" })),
      ...(F.poles ?? []).map((z) => ({ z, w: null, kind: "pole" })),
    ];
    boundsStart = bbox((p) => p.z);
    boundsEnd = bbox((p) => p.w, true, F.fitImageTo);
    if (F.fitImageTo) {
      // include 1 and leave a margin, so the curves near the fitted line stay in view
      const b = boundsEnd;
      b.x1 = Math.max(b.x1, 1);
      const mx = 0.15 * (b.x1 - b.x0), my = 0.15 * (b.y1 - b.y0);
      Object.assign(b, { x0: b.x0 - mx, x1: b.x1 + mx, y0: b.y0 - my, y1: b.y1 + my });
    }
    canvas.dataset.ready = "true";
    canvas.dataset.fn = current;
    canvas.setAttribute(
      "aria-label",
      `A grid in the ${v()}-plane morphing into its image under ${F.label.includes("(") ? F.label : `f(z) = ${F.label}`}. ${F.about}`,
    );
    if (settingsRow.dataset.fn !== current) {
      settingsRow.dataset.fn = current;
      settingsRow.replaceChildren(
        ...(F.settings ?? []).map((s) => select(s.label, s.values, params[s.key], (x) => { params[s.key] = x; rebuild(); })),
      );
    }
    settingsRow.style.display = F.settings ? "" : "none"; // .viz-controls sets display, which beats [hidden]
    specialOnlyBox.style.display = F.special ? "" : "none";
    about.textContent = F.about;
    legend.innerHTML =
      `<span style="color:var(--series-1)">━</span> vertical lines (Re ${v()} fixed) &nbsp; ` +
      `<span style="color:var(--series-2)">━</span> horizontal lines (Im ${v()} fixed)` +
      (F.specialLabel ? ` &nbsp; <span style="color:var(--series-3)">━</span> ${F.specialLabel}` : "") +
      (marks.some((m) => m.kind === "zero") ? " &nbsp; ● zero" : "") +
      (marks.some((m) => m.kind === "pole") ? " &nbsp; ✕ pole" : "");
    draw();
  }
  function bbox(get, includeOrigin = false, onlyLines = null) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const L of lines) for (const p of onlyLines && !onlyLines(L) ? [] : L.pts) {
      const z = get(p);
      if (!Number.isFinite(z.re) || !Number.isFinite(z.im)) continue;
      x0 = Math.min(x0, z.re); x1 = Math.max(x1, z.re);
      y0 = Math.min(y0, z.im); y1 = Math.max(y1, z.im);
    }
    if (includeOrigin) { x0 = Math.min(x0, 0); x1 = Math.max(x1, 0); y0 = Math.min(y0, 0); y1 = Math.max(y1, 0); }
    return { x0, x1, y0, y1 };
  }
  const mix = (a, b, k) => a + (b - a) * k;

  // ---- geometry (equal scales on both axes, so angles on screen are true angles)
  let W = 0, H = 0;
  function fit() {
    const w = Math.max(1, Math.floor(container.clientWidth));
    if (w === W) return false;
    W = w;
    H = Math.round(Math.max(280, Math.min(560, w * 0.8)));
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }
  function currentView() {
    const a = boundsStart, b = boundsEnd;
    const k = lambda;
    const box = fixedAxes
      ? { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1) }
      : { x0: mix(a.x0, b.x0, k), x1: mix(a.x1, b.x1, k), y0: mix(a.y0, b.y0, k), y1: mix(a.y1, b.y1, k) };
    const pad = 28;
    const spanX = Math.max(box.x1 - box.x0, 1e-6), spanY = Math.max(box.y1 - box.y0, 1e-6);
    const scale = Math.min((W - 2 * pad) / spanX, (H - 2 * pad) / spanY);
    const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
    return {
      scale,
      X: (re) => W / 2 + (re - cx) * scale,
      Y: (im) => H / 2 - (im - cy) * scale,
      re: (x) => cx + (x - W / 2) / scale,
      im: (y) => cy - (y - H / 2) / scale,
    };
  }
  const pos = (p) => ({ re: mix(p.z.re, p.w.re, lambda), im: mix(p.z.im, p.w.im, lambda) });

  // ---- drawing
  function draw() {
    if (!lines.length || !W) return;
    const tk = tokens();
    const vw = currentView();
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = tk.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.font = tk.font;

    // axes + ticks
    const reMin = vw.re(0), reMax = vw.re(W), imMin = vw.im(H), imMax = vw.im(0);
    ctx.strokeStyle = tk.border;
    ctx.fillStyle = tk.muted;
    ctx.lineWidth = 1;
    for (const x of niceTicks(reMin, reMax, Math.max(3, Math.round(W / 90)))) {
      const X = vw.X(x);
      ctx.beginPath(); ctx.moveTo(X, H - 18); ctx.lineTo(X, H - 12); ctx.stroke();
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      ctx.fillText(fmt(x), X, H - 2);
    }
    for (const y of niceTicks(imMin, imMax, Math.max(3, Math.round(H / 70)))) {
      const Y = vw.Y(y);
      ctx.beginPath(); ctx.moveTo(0, Y); ctx.lineTo(6, Y); ctx.stroke();
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(fmt(y) + "i", 8, Y);
    }
    ctx.strokeStyle = tk.muted;
    ctx.globalAlpha = 0.5;
    if (imMin < 0 && imMax > 0) { ctx.beginPath(); ctx.moveTo(0, vw.Y(0)); ctx.lineTo(W, vw.Y(0)); ctx.stroke(); }
    if (reMin < 0 && reMax > 0) { ctx.beginPath(); ctx.moveTo(vw.X(0), 0); ctx.lineTo(vw.X(0), H); ctx.stroke(); }
    ctx.globalAlpha = 1;

    // faint original grid
    if (ghost && lambda > 0) {
      ctx.strokeStyle = tk.muted;
      ctx.globalAlpha = 0.18;
      ctx.lineWidth = 1;
      for (const L of lines) {
        const a = L.pts[0].z, b = L.pts[L.pts.length - 1].z;
        ctx.beginPath(); ctx.moveTo(vw.X(a.re), vw.Y(a.im)); ctx.lineTo(vw.X(b.re), vw.Y(b.im)); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // grid lines: horizontal, then vertical, then the highlighted ones on top
    const [cV, cH, cSpecial] = tk.series;
    const hideSpecial = specialOnly && fnOf().special;
    const layers = [
      (L) => !hideSpecial && !L.special && L.kind === "h",
      (L) => !hideSpecial && !L.special && L.kind === "v",
      (L) => L.special,
    ];
    for (const inLayer of layers) {
      for (const L of lines) {
        if (!inLayer(L)) continue;
        ctx.strokeStyle = L.special ? cSpecial : L.kind === "v" ? cV : cH;
        ctx.lineWidth = L.special ? 2.5 : 1.25;
        ctx.globalAlpha = L.special ? 1 : 0.8;
        ctx.beginPath();
        let pen = false;
        for (const p of L.pts) {
          const z = pos(p);
          const X = vw.X(z.re), Y = vw.Y(z.im);
          // Lift the pen well outside the canvas, so a jump across a pole (or off to a huge value) is
          // never drawn as a straight line through the picture.
          if (!Number.isFinite(X) || !Number.isFinite(Y) || X < -W || X > 2 * W || Y < -H || Y > 2 * H) { pen = false; continue; }
          if (pen) ctx.lineTo(X, Y); else { ctx.moveTo(X, Y); pen = true; }
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // zeros slide to 0; poles fade out (their image is at infinity)
    for (const m of marks) {
      ctx.fillStyle = tk.text;
      ctx.strokeStyle = tk.text;
      if (m.kind === "zero") {
        const z = { re: mix(m.z.re, 0, lambda), im: mix(m.z.im, 0, lambda) };
        ctx.beginPath(); ctx.arc(vw.X(z.re), vw.Y(z.im), 4.5, 0, 2 * Math.PI); ctx.fill();
      } else if (lambda < 1) {
        ctx.globalAlpha = 1 - lambda;
        const X = vw.X(m.z.re), Y = vw.Y(m.z.im);
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(X - 5, Y - 5); ctx.lineTo(X + 5, Y + 5); ctx.moveTo(X + 5, Y - 5); ctx.lineTo(X - 5, Y + 5); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // landmarks in the image plane, faded in over the second half
    if (lambda > 0.5) {
      ctx.globalAlpha = Math.min(1, (lambda - 0.5) * 2);
      if (!marks.some((m) => m.kind === "zero")) mark(vw, 0, 0, "0", tk.text, true);
      for (const m of fnOf().imageMarks ?? []) mark(vw, m.re, m.im, m.label, tk.text, false);
      ctx.globalAlpha = 1;
    }

    // hover: nearest sample point
    if (hover) {
      let best = null, bd = 144; // within 12px
      for (const L of lines) for (const p of L.pts) {
        const z = pos(p);
        const dx = vw.X(z.re) - hover.x, dy = vw.Y(z.im) - hover.y;
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = p; }
      }
      if (best) {
        const z = pos(best);
        ctx.fillStyle = tk.text;
        ctx.beginPath(); ctx.arc(vw.X(z.re), vw.Y(z.im), 4, 0, 2 * Math.PI); ctx.fill();
        readout.textContent = `${v()} = ${format(best.z, 3)}   →   ${name()}(${v()}) = ${format(best.w, 4)}   (size ${abs(best.w).toFixed(4)})`;
      } else readout.textContent = HOVER_DEFAULT;
    }
    canvas.dataset.lambda = lambda.toFixed(3);
  }
  function mark(vw, re, im, label, color, hollow) {
    const X = vw.X(re), Y = vw.Y(im);
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(X, Y, 4, 0, 2 * Math.PI);
    hollow ? ctx.stroke() : ctx.fill();
    ctx.textAlign = "left"; ctx.textBaseline = "bottom";
    ctx.fillText(label, X + 6, Y - 4);
  }
  function fmt(x) {
    const r = Math.round(x * 1000) / 1000;
    return Object.is(r, -0) ? "0" : String(r);
  }

  function setLambda(k) {
    lambda = Math.min(1, Math.max(0, k));
    slider.value = String(Math.round(lambda * 1000));
    lambdaOut.textContent = lambda === 0 ? `grid (${v()})` : lambda === 1 ? `image ${name()}(${v()})` : `blend ${lambda.toFixed(2)}`;
    if (!raf) play.textContent = lambda >= 1 ? "Play back ◀" : "Play ▶";
    draw();
  }
  function setFn(id) {
    stop();
    current = id;
    for (const b of fnButtons) b.setAttribute("aria-pressed", String(b.dataset.fn === id));
    rebuild();
    setLambda(lambda);
  }

  // ---- animation
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    play.textContent = lambda >= 1 ? "Play back ◀" : "Play ▶";
  }
  function togglePlay() {
    if (raf) return stop();
    const from = lambda;
    const to = lambda >= 1 ? 0 : 1;
    // start at the progress whose eased value matches the current blend, so a resumed play doesn't jump
    let u0 = 0;
    for (let i = 0; i <= 200; i++) {
      const u = i / 200;
      if (to === 1 ? ease(u) <= from : 1 - ease(u) >= from) u0 = u;
    }
    const start = performance.now() - u0 * duration;
    play.textContent = "Pause ❚❚";
    const step = (now) => {
      const u = Math.min(1, (now - start) / duration);
      setLambda(to === 1 ? ease(u) : 1 - ease(u));
      if (u < 1) raf = requestAnimationFrame(step);
      else { raf = 0; stop(); }
    };
    raf = requestAnimationFrame(step);
  }

  // ---- events
  const onMove = (e) => {
    const r = canvas.getBoundingClientRect();
    hover = { x: e.clientX - r.left, y: e.clientY - r.top };
    draw();
  };
  const onLeave = () => { hover = null; readout.textContent = HOVER_DEFAULT; draw(); };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerdown", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  const ro = new ResizeObserver(() => { if (fit()) draw(); });
  ro.observe(container);
  const offTheme = onThemeChange(draw);

  fit();
  setFn(current);
  setLambda(options.lambda ?? 0);
  stop();

  return {
    destroy() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      offTheme();
      container.replaceChildren();
    },
  };
}
