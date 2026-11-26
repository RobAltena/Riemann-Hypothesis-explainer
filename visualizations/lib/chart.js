// Small shared helpers for canvas charts. Not a visualization itself (nothing to mount).

/** Read the site's colour tokens (call at draw time so theme changes are picked up). */
export function tokens() {
  const css = getComputedStyle(document.documentElement);
  const v = (name) => css.getPropertyValue(name).trim();
  return {
    bg: v("--bg"),
    surface: v("--surface"),
    text: v("--text"),
    muted: v("--muted"),
    border: v("--border"),
    series: [v("--series-1"), v("--series-2"), v("--series-3")],
    font: "12px system-ui, -apple-system, Segoe UI, sans-serif",
  };
}

/**
 * A canvas that fills the container's width at a fixed CSS height and stays sharp on HiDPI screens.
 * Calls `onResize()` whenever the width changes. Returns { canvas, ctx, width, height, destroy }.
 */
export function responsiveCanvas(container, { height = 320, label = "", onResize }) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("role", "img");
  if (label) canvas.setAttribute("aria-label", label);
  canvas.style.width = "100%";
  canvas.style.height = `${height}px`;
  container.append(canvas);
  const ctx = canvas.getContext("2d");
  const state = { canvas, ctx, width: 0, height };
  const fit = (notify = true) => {
    const w = Math.max(1, Math.floor(canvas.clientWidth));
    if (w === state.width) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    state.width = w;
    if (notify) onResize?.();
  };
  // Size synchronously without calling back (the caller hasn't received `state` yet and draws
  // itself after mounting); later size changes call onResize.
  fit(false);
  const ro = new ResizeObserver(() => fit());
  ro.observe(container);
  state.destroy = () => {
    ro.disconnect();
    canvas.remove();
  };
  return state;
}

/** Re-run `callback` when the colour scheme changes (OS setting or <html data-theme>). Returns an unsubscribe function. */
export function onThemeChange(callback) {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", callback);
  const mo = new MutationObserver(callback);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => {
    mq.removeEventListener("change", callback);
    mo.disconnect();
  };
}

/** About `count` "nice" tick values (1, 2, 5 × 10^k steps) covering [min, max]. */
export function niceTicks(min, max, count = 5) {
  const span = max - min;
  if (!(span > 0)) return [min];
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const ticks = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return ticks;
}

/** Compact axis label: 1,500 / 25k / 2.5M. */
export function compact(x) {
  const a = Math.abs(x);
  const trim = (v) => Number(v.toFixed(2)).toString();
  if (a >= 1e6) return `${trim(x / 1e6)}M`;
  if (a >= 1e4) return `${trim(x / 1e3)}k`;
  return x.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/** Full number with thousands separators and up to `digits` decimals. */
export const full = (x, digits = 0) =>
  x.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits });

/** Push label y-positions apart so none are closer than `gap` px (keeps order). */
export function spreadLabels(ys, gap, min, max) {
  const order = ys.map((y, i) => [y, i]).sort((a, b) => a[0] - b[0]);
  for (let k = 1; k < order.length; k++) order[k][0] = Math.max(order[k][0], order[k - 1][0] + gap);
  const overflow = order.at(-1)[0] - max;
  if (overflow > 0) for (const o of order) o[0] -= overflow;
  for (let k = order.length - 2; k >= 0; k--) order[k][0] = Math.min(order[k][0], order[k + 1][0] - gap);
  if (order[0][0] < min) for (const o of order) o[0] += min - order[0][0];
  const out = [];
  for (const [y, i] of order) out[i] = y;
  return out;
}
