// Spacing statistics of the zeros of ζ, for connections.html (visualizations/zero-spacing.js).
//
// Zeros get denser with height (about (1/2π) ln(t/2π) per unit of t), so raw gaps shrink. "Unfolding"
// rescales them so the average gap is 1 at every height: each zero γ is replaced by the smooth part of the
// zero-counting function, x = θ(γ)/π + 1 (θ = Riemann–Siegel theta), and the gaps between the x's are the
// normalized spacings. Their mean is then close to 1 automatically (not exactly: the count also has the
// small wobbling part S(t)).
//
// Predictions:
//   GUE (random Hermitian matrices), nearest-neighbour spacing: no closed form. We draw the Wigner surmise
//     for β = 2, p(s) = (32/π²) s² e^(−4s²/π), the exact answer for 2×2 matrices and very close to the
//     large-matrix answer. Pages must call it an approximation.
//   GUE pair correlation (Montgomery's conjecture for the zeros): 1 − (sin πu / πu)², exact in the limit.
//   Poisson (independent random points): spacing e^(−s), pair correlation 1.
//
// Tested in tests/connections.test.mjs.

import { theta } from "./zeta.js";

/** Unfolded positions θ(γ)/π + 1 of the given zero heights (ascending in, ascending out). */
export function unfold(gammas) {
  return Float64Array.from(gammas, (g) => theta(g) / Math.PI + 1);
}

/** Normalized nearest-neighbour spacings of zeros[from … to − 1] (0-based indices). */
export function spacings(gammas, from = 0, to = gammas.length) {
  const x = unfold(gammas.slice(from, to));
  const out = new Float64Array(x.length - 1);
  for (let i = 0; i + 1 < x.length; i++) out[i] = x[i + 1] - x[i];
  return out;
}

/** All differences x_m − x_n (m > n) up to uMax between unfolded positions, for pair correlation. */
export function pairDifferences(gammas, from = 0, to = gammas.length, uMax = 3) {
  const x = unfold(gammas.slice(from, to));
  const out = [];
  for (let i = 0; i < x.length; i++) {
    for (let j = i + 1; j < x.length && x[j] - x[i] <= uMax; j++) out.push(x[j] - x[i]);
  }
  return Float64Array.from(out);
}

export const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;

/** Wigner surmise for GUE (β = 2): an approximation to the GUE nearest-neighbour spacing density. */
export const wignerGUE = (s) => (32 / Math.PI ** 2) * s * s * Math.exp((-4 * s * s) / Math.PI);
/** Poisson spacing density (independent random points with mean gap 1). */
export const poissonSpacing = (s) => Math.exp(-s);
/** Montgomery's pair-correlation density 1 − (sin πu / πu)². */
export function montgomery(u) {
  if (Math.abs(u) < 1e-8) return 0;
  const v = Math.sin(Math.PI * u) / (Math.PI * u);
  return 1 - v * v;
}

/** ∫_a^b f by composite Simpson's rule with n (even) intervals. */
export function integrate(f, a, b, n = 2000) {
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(a + i * h);
  return (s * h) / 3;
}

/** Histogram of values in [0, max) with `bins` equal bins, normalized as a density (area = share in range). */
export function densityHistogram(values, max, bins) {
  const counts = new Float64Array(bins);
  const w = max / bins;
  for (const v of values) {
    const k = Math.floor(v / w);
    if (k >= 0 && k < bins) counts[k]++;
  }
  return Float64Array.from(counts, (c) => c / (values.length * w));
}
