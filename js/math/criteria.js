// Elementary statements equivalent to the Riemann Hypothesis, for why-it-matters.html.
//
//   Robin (1984):    RH ⇔ σ(n) < e^γ · n · ln ln n   for every n > 5040.
//   Lagarias (2002): RH ⇔ σ(n) ≤ H_n + e^(H_n) · ln H_n   for every n ≥ 1 (equality only at n = 1).
//   Littlewood (1912): RH ⇔ M(x) = O(x^(1/2+ε)) for every ε > 0 (M is in primes.js).
//
// These functions only *check* the inequalities over a finite range; they prove nothing about RH.
// Tested in tests/why-it-matters.test.mjs.

import { sigmaTable } from "./primes.js";

export const EULER_GAMMA = 0.5772156649015329;
/** e^γ ≈ 1.7810724, the constant in Robin's inequality (and the lim sup of σ(n)/(n ln ln n), Gronwall 1913). */
export const E_GAMMA = Math.exp(EULER_GAMMA);
/** The largest n that breaks Robin's inequality; RH ⇔ there is no larger one. */
export const ROBIN_LAST = 5040;

/** σ(n) / (n ln ln n), for n ≥ 3 (ln ln n ≤ 0 for n ≤ 2). Robin's inequality says this is < e^γ. */
export function robinRatio(n, sigmaN) {
  if (!(n >= 3)) throw new RangeError(`robinRatio: needs n ≥ 3, got ${n}`);
  return sigmaN / (n * Math.log(Math.log(n)));
}

/**
 * Every n with 3 ≤ n ≤ nMax for which Robin's inequality fails (σ(n) ≥ e^γ n ln ln n), plus the n > 5040
 * that comes closest to failing. `sig` may be passed in to reuse a sigmaTable.
 */
export function robinScan(nMax, sig = sigmaTable(nMax)) {
  const violations = [];
  let closest = null;
  for (let n = 3; n <= nMax; n++) {
    const r = robinRatio(n, sig[n]);
    if (r >= E_GAMMA) violations.push(n);
    else if (n > ROBIN_LAST && (!closest || r > closest.ratio)) closest = { n, ratio: r };
  }
  return { violations, closest };
}

/** Harmonic number H_n = 1 + 1/2 + … + 1/n. */
export function harmonic(n) {
  let h = 0;
  for (let k = 1; k <= n; k++) h += 1 / k;
  return h;
}

/** The right-hand side of Lagarias's inequality, H + e^H ln H, given H = H_n. */
export const lagariasBound = (H) => H + Math.exp(H) * Math.log(H);
