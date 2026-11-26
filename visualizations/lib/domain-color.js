// The site's domain-colouring convention, shared by every picture of a complex function and by
// its legend, so the two can't drift apart. Pure functions; nothing to mount.
//
//   hue        = argument of w, counterclockwise from the positive real axis:
//                0° red (positive real) → 90° yellow-green (positive imaginary) → 180° cyan
//                (negative real) → 270° violet (negative imaginary) → back to red.
//   lightness  = (2/π)·arctan|w|: black at w = 0, full colour at |w| = 1, white as |w| → ∞.
//   saturation = 100 %.
// So a zero is a black point with every colour around it, and a pole is a white point.

/** Lightness in [0, 1] for modulus m ≥ 0 (NaN/∞ count as ∞). */
export function lightness(m) {
  if (!(m < Infinity)) return 1;
  return (2 / Math.PI) * Math.atan(m);
}

/** Hue in degrees [0, 360) for w = re + i·im. */
export function hue(re, im) {
  const deg = (Math.atan2(im, re) * 180) / Math.PI;
  return deg < 0 ? deg + 360 : deg;
}

/**
 * [r, g, b] (0–255) for w = re + i·im under the site convention.
 * phaseOnly: drop the brightness and show the angle alone at full colour (a "phase portrait"), for
 * places where the size is uniformly tiny or huge and would hide the colours (ζ on the negative axis).
 */
export function colorFor(re, im, phaseOnly = false) {
  const m = Math.hypot(re, im);
  if (!Number.isFinite(m)) return phaseOnly && !Number.isNaN(m) ? hslToRgb(hue(re, im), 0.5) : [255, 255, 255];
  if (phaseOnly) return m === 0 ? [0, 0, 0] : hslToRgb(hue(re, im), 0.5);
  return hslToRgb(hue(re, im), lightness(m));
}

/** HSL with saturation 1 → [r, g, b] in 0–255. h in degrees, l in [0, 1]. */
export function hslToRgb(h, l) {
  const a = Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}

/** Hue in degrees of an [r, g, b] colour (for tests that read pixels back); NaN for greys. */
export function rgbHue([r, g, b]) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d === 0) return NaN;
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

/**
 * Winding number of the hue along a closed loop of colours: +1 once round counterclockwise in
 * hue order (a simple zero), −1 the other way (a simple pole), 2 for a double zero, …
 */
export function hueWinding(colors) {
  const hues = colors.map(rgbHue).filter((h) => !Number.isNaN(h));
  let total = 0;
  for (let i = 0; i < hues.length; i++) {
    let d = hues[(i + 1) % hues.length] - hues[i];
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    total += d;
  }
  return Math.round(total / 360);
}
