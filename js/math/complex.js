// Complex arithmetic for the visualizations. Plain {re, im} objects; every function returns a new
// object and never mutates its arguments.
//
// Branch conventions (used everywhere on the site):
//   arg(z)   is in (−π, π]  — the cut is the negative real axis, and −0 is treated as +0 there,
//            so arg(−1) = π whatever the sign of the zero imaginary part.
//   log(z)   = ln|z| + i·arg(z)   (principal branch)
//   pow(z,w) = exp(w · log z)     (principal value). Consequently (z^a)^b ≠ z^(ab) in general:
//            ((−1)^2)^(1/2) = 1 but (−1)^1 = −1. The identity does hold for real z > 0 with real a
//            (any complex b); with complex a, Im(a·ln z) can leave (−π, π] and the identity fails.

/** Make a complex number. */
export const c = (re, im = 0) => ({ re, im });

export const ZERO = c(0, 0);
export const ONE = c(1, 0);
export const I = c(0, 1);

export const fromPolar = (r, theta) => c(r * Math.cos(theta), r * Math.sin(theta));

export const add = (a, b) => c(a.re + b.re, a.im + b.im);
export const sub = (a, b) => c(a.re - b.re, a.im - b.im);
export const neg = (a) => c(-a.re, -a.im);
export const conj = (a) => c(a.re, -a.im);
export const scale = (a, k) => c(a.re * k, a.im * k);

export const mul = (a, b) => c(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);

/** a / b, scaled to avoid overflow/underflow (Smith's algorithm). Division by 0 gives NaN parts. */
export function div(a, b) {
  if (Math.abs(b.re) >= Math.abs(b.im)) {
    const r = b.im / b.re;
    const d = b.re + b.im * r;
    return c((a.re + a.im * r) / d, (a.im - a.re * r) / d);
  }
  const r = b.re / b.im;
  const d = b.re * r + b.im;
  return c((a.re * r + a.im) / d, (a.im * r - a.re) / d);
}

export const inv = (a) => div(ONE, a);

/** |z|, computed without overflow. */
export const abs = (a) => Math.hypot(a.re, a.im);
/** |z|², cheaper than abs when only comparing sizes. */
export const abs2 = (a) => a.re * a.re + a.im * a.im;

/**
 * Principal argument in (−π, π]. On the negative real axis, im = −0 is treated as +0 (→ π).
 * Just below the axis (e.g. im = −1e−300) the true value rounds to −π, which is returned as is.
 */
export function arg(a) {
  if (a.im === 0 && a.re < 0) return Math.PI; // also catches −0
  return Math.atan2(a.im, a.re);
}

export function exp(a) {
  const m = Math.exp(a.re);
  return c(m * Math.cos(a.im), m * Math.sin(a.im));
}

/** Principal logarithm. log(0) = −∞ + 0i. */
export const log = (a) => c(Math.log(abs(a)), arg(a));

/**
 * Principal power z^w = exp(w log z).
 * 0^0 = 1; 0^w = 0 when Re(w) > 0; otherwise 0^w is undefined and returns NaN parts.
 */
export function pow(z, w) {
  if (z.re === 0 && z.im === 0) {
    if (w.re === 0 && w.im === 0) return c(1, 0);
    return w.re > 0 ? c(0, 0) : c(NaN, NaN);
  }
  return exp(mul(w, log(z)));
}

/** x^w for real x > 0 and complex w, e.g. n^(−s) in the zeta series. Faster than pow. */
export function rpow(x, w) {
  const lx = Math.log(x);
  const m = Math.exp(w.re * lx);
  const t = w.im * lx;
  return c(m * Math.cos(t), m * Math.sin(t));
}

/** Principal square root (Re ≥ 0), computed stably. */
export function sqrt(a) {
  if (a.re === 0 && a.im === 0) return c(0, 0);
  const r = abs(a);
  const t = Math.sqrt((r + Math.abs(a.re)) / 2);
  if (a.re >= 0) return c(t, a.im / (2 * t));
  // Same cut convention as arg(): −0 counts as +0, so sqrt(−1 − 0i) = +i, matching pow(z, 1/2).
  return c(Math.abs(a.im) / (2 * t), a.im < 0 ? -t : t);
}

export function sin(a) {
  return c(Math.sin(a.re) * Math.cosh(a.im), Math.cos(a.re) * Math.sinh(a.im));
}

export function cos(a) {
  return c(Math.cos(a.re) * Math.cosh(a.im), -Math.sin(a.re) * Math.sinh(a.im));
}

/** True if |a − b| ≤ tol · max(1, |b|)  (relative for large values, absolute near 0). */
export const isClose = (a, b, tol = 1e-12) => abs(sub(a, b)) <= tol * Math.max(1, abs(b));

/** Readable form for labels and readouts, e.g. "0.5 + 14.1347i". */
export function format(a, digits = 4) {
  const f = (x) => Number(x.toFixed(digits)).toString();
  if (a.im === 0) return f(a.re);
  const im = `${f(Math.abs(a.im))}i`;
  if (a.re === 0) return a.im < 0 ? `−${im}` : im;
  return `${f(a.re)} ${a.im < 0 ? "−" : "+"} ${im}`;
}
