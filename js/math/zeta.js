// The Riemann zeta function and friends, in double precision.
//
//   zeta(s)          ζ(s) for any complex s (ζ(1) = +∞). Dispatches:
//                      Re(s) ≥ 0 → Euler–Maclaurin summation (zetaEM)
//                      Re(s) < 0 → functional equation ζ(s) = 2^s π^(s−1) sin(πs/2) Γ(1−s) ζ(1−s),
//                                  evaluated in log space so large |t| doesn't overflow
//   zetaEM(s)        Euler–Maclaurin directly (valid for any s ≠ 1; most accurate for Re(s) ≥ −3)
//   zetaBorwein(s)   Borwein's accelerated alternating series, Re(s) > 0. An independent method,
//                    kept for cross-checks. Inaccurate near the zeros of 1 − 2^(1−s) on Re(s) = 1.
//   theta(t)         Riemann–Siegel theta θ(t) = arg Γ(1/4 + it/2) − (t/2) ln π (continuous branch)
//   hardyZ(t)        Z(t) = e^(iθ(t)) ζ(1/2 + it), real for real t. Sign changes = zeros on the line.
//                    Euler–Maclaurin for |t| < RS_MIN_T, Riemann–Siegel (4 correction terms) above.
//   zetaCritical(t)  ζ(1/2 + it) = Z(t) e^(−iθ(t)) — fast at large t.
//   loggamma(z), gamma(z)
//
// Accuracy (checked in tests/zeta.test.mjs):
//   zeta / zetaEM: ~1e−13 relative for |t| ≤ 1000 and −10 ≤ Re(s) ≤ 50.
//   hardyZ: ≤ ~1e−9 absolute. Below RS_MIN_T it's Euler–Maclaurin (~1e−12). Above it, Riemann–Siegel's
//           truncation error ≈ 0.03·t^(−9/4) until it meets the double-precision floor of roughly
//           1e−10·(t/10⁴), which comes from cosines of arguments around t·ln t.
// Cost: Euler–Maclaurin needs about 0.65·|s| terms, so time grows linearly with |t|.
// Riemann–Siegel needs √(t/2π) terms. Measured in Node 24 (2026-11-26): zeta() at |t| ≤ 100
// averages ~0.004 ms per call; hardyZ(10⁴) ~0.02 ms.

import { c, ONE, I, add, sub, mul, div, neg, scale, abs, exp, log, rpow, sin } from "./complex.js";

// ---------------------------------------------------------------- Bernoulli numbers
// B_2 … B_30 (exact rationals). The test suite checks them against ζ(2k).
const BERNOULLI = [
  1 / 6, -1 / 30, 1 / 42, -1 / 30, 5 / 66, -691 / 2730, 7 / 6, -3617 / 510, 43867 / 798,
  -174611 / 330, 854513 / 138, -236364091 / 2730, 8553103 / 6, -23749461029 / 870,
  8615841276005 / 14322,
];
export const bernoulli2k = (k) => BERNOULLI[k - 1]; // B_{2k}, k = 1…15

const factorial = (n) => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; };
// B_{2k} / (2k)! for the Euler–Maclaurin correction terms.
const EM_COEF = BERNOULLI.map((b, i) => b / factorial(2 * (i + 1)));
const EM_TERMS = 14; // corrections through B_28

// ---------------------------------------------------------------- gamma

/**
 * ln Γ(z) on the branch that is continuous for Re(z) > 0 (needed for θ(t)).
 * Stirling's series after shifting so Re(z) ≥ 15. For Re(z) ≤ 0 use gamma().
 */
export function loggamma(z) {
  if (!(z.re > 0)) throw new RangeError("loggamma: needs Re(z) > 0 (use gamma() for the left half-plane)");
  let shift = c(0, 0);
  while (z.re < 15) {
    shift = add(shift, log(z));
    z = add(z, ONE);
  }
  // (z − 1/2) ln z − z + ln(2π)/2 + Σ B_{2k} / (2k(2k−1) z^{2k−1})
  const lz = log(z);
  let r = add(sub(mul(sub(z, c(0.5)), lz), z), c(0.5 * Math.log(2 * Math.PI)));
  const z2inv = div(ONE, mul(z, z));
  let zpow = div(ONE, z);
  for (let k = 1; k <= 10; k++) {
    r = add(r, scale(zpow, BERNOULLI[k - 1] / (2 * k * (2 * k - 1))));
    zpow = mul(zpow, z2inv);
  }
  return sub(r, shift);
}

/** Γ(z) for any complex z (poles at 0, −1, −2, … return non-finite values). */
export function gamma(z) {
  if (z.re >= 0.5) return exp(loggamma(z));
  // Reflection: Γ(z) = π / (sin(πz) Γ(1−z))
  return div(c(Math.PI), mul(sin(scale(z, Math.PI)), exp(loggamma(sub(ONE, z)))));
}

/** ln sin(z) on some branch, without overflow for large |Im z| (only used under exp). */
function logSin(z) {
  if (Math.abs(z.im) < 20) return log(sin(z));
  if (z.im > 0) {
    // sin z = (i/2) e^{−iz} (1 − e^{2iz})
    return add(add(c(-Math.LN2, Math.PI / 2), mul(c(0, -1), z)), log(sub(ONE, exp(mul(c(0, 2), z)))));
  }
  // sin z = (−i/2) e^{iz} (1 − e^{−2iz})
  return add(add(c(-Math.LN2, -Math.PI / 2), mul(I, z)), log(sub(ONE, exp(mul(c(0, -2), z)))));
}

// ---------------------------------------------------------------- zeta

const isOne = (s) => s.re === 1 && s.im === 0;

/**
 * Euler–Maclaurin: ζ(s) = Σ_{n<N} n^−s + N^(1−s)/(s−1) + N^−s/2 + Σ_k B_2k/(2k)! · s(s+1)…(s+2k−2) · N^(1−s−2k).
 * N is chosen so |s + 2·EM_TERMS| / (2πN) ≤ 1/4, which makes the omitted tail below ~1e−16.
 */
export function zetaEM(s) {
  if (isOne(s)) return c(Infinity, 0);
  const N = Math.max(10, Math.ceil(0.65 * Math.hypot(s.re + 2 * EM_TERMS, s.im)));
  const ms = neg(s);
  let sum = c(0, 0);
  for (let n = 1; n < N; n++) sum = add(sum, rpow(n, ms));
  const Ns = rpow(N, ms); // N^−s
  sum = add(sum, div(scale(Ns, N), sub(s, ONE)));
  sum = add(sum, scale(Ns, 0.5));
  let prod = s; // s(s+1)…(s+2k−2)
  let Npow = scale(Ns, 1 / N); // N^(−s−2k+1)
  const invN2 = 1 / (N * N);
  for (let k = 1; k <= EM_TERMS; k++) {
    const term = scale(mul(prod, Npow), EM_COEF[k - 1]);
    sum = add(sum, term);
    if (abs(term) < 1e-17 * abs(sum)) break;
    prod = mul(prod, mul(add(s, c(2 * k - 1)), add(s, c(2 * k))));
    Npow = scale(Npow, invN2);
  }
  return sum;
}

/** Functional equation, for Re(s) < 0. Uses Euler–Maclaurin for ζ(1−s), where Re(1−s) > 1. */
function zetaReflect(s) {
  // Trivial zeros exactly.
  if (s.im === 0 && Number.isInteger(s.re) && s.re % 2 === 0) return c(0, 0);
  const w = sub(ONE, s);
  const logFactor = add(
    add(scale(s, Math.LN2), scale(sub(s, ONE), Math.log(Math.PI))),
    add(logSin(scale(s, Math.PI / 2)), loggamma(w)),
  );
  return mul(exp(logFactor), zetaEM(w));
}

/** ζ(s) for any complex s. ζ(1) = +∞ (simple pole). */
export function zeta(s) {
  if (isOne(s)) return c(Infinity, 0);
  return s.re < 0 ? zetaReflect(s) : zetaEM(s);
}

// Borwein (1991), "An efficient algorithm for the Riemann zeta function", Algorithm 2.
// d_k = n Σ_{i≤k} (n+i−1)! 4^i / ((n−i)! (2i)!).  Weights computed in log space (no overflow).
const borweinCache = new Map();
function borweinWeights(n) {
  if (borweinCache.has(n)) return borweinCache.get(n);
  const lt = new Float64Array(n + 1);
  lt[0] = -Math.log(n);
  for (let i = 0; i < n; i++) lt[i + 1] = lt[i] + Math.log((4 * (n + i) * (n - i)) / ((2 * i + 1) * (2 * i + 2)));
  const max = Math.max(...lt);
  const w = Array.from(lt, (x) => Math.exp(x - max));
  // tail_k / total = (d_n − d_k) / d_n
  const tails = new Float64Array(n);
  let acc = 0;
  for (let k = n; k >= 1; k--) {
    acc += w[k];
    tails[k - 1] = acc;
  }
  const total = acc + w[0];
  for (let k = 0; k < n; k++) tails[k] /= total;
  borweinCache.set(n, tails);
  return tails;
}

/** Borwein's algorithm, for Re(s) > 0. ~1e−13 accuracy for |t| ≤ 300 away from Re(s) = 1 points where 2^(1−s) = 1. */
export function zetaBorwein(s) {
  if (!(s.re > 0)) throw new RangeError("zetaBorwein: needs Re(s) > 0");
  if (isOne(s)) return c(Infinity, 0);
  const n = Math.ceil(0.9 * Math.abs(s.im) + 30);
  const tails = borweinWeights(n);
  const ms = neg(s);
  let sum = c(0, 0);
  for (let k = 0; k < n; k++) {
    const term = scale(rpow(k + 1, ms), tails[k]);
    sum = k % 2 ? sub(sum, term) : add(sum, term);
  }
  return div(sum, sub(ONE, rpow(2, sub(ONE, s))));
}

// ---------------------------------------------------------------- the critical line

/** Riemann–Siegel theta θ(t) = Im ln Γ(1/4 + it/2) − (t/2) ln π. Odd in t; θ(0) = 0. */
export function theta(t) {
  if (t < 0) return -theta(-t);
  if (t === 0) return 0;
  if (t > 200) {
    // Asymptotic expansion, error < 1e−15 here.
    return (t / 2) * Math.log(t / (2 * Math.PI)) - t / 2 - Math.PI / 8 + 1 / (48 * t) + 7 / (5760 * t ** 3)
      + 31 / (80640 * t ** 5);
  }
  return loggamma(c(0.25, t / 2)).im - (t / 2) * Math.log(Math.PI);
}

/** Use Riemann–Siegel for |t| at or above this; Euler–Maclaurin below. */
// Riemann–Siegel truncation error (after C3) is ≈ 0.03·t^(−9/4): ~1e−9 at t = 2000. Below that,
// Euler–Maclaurin is both more accurate and still cheap (~0.06 ms at t = 2000).
export const RS_MIN_T = 2000;

// Ψ(p) = cos(2π(p² − p − 1/16)) / cos(2πp), entire in p (removable singularities at 1/4, 3/4).
function psiComplex(z) {
  const num = cosC(scale(add(mul(z, z), c(-1 / 16 - z.re, -z.im)), 2 * Math.PI));
  const den = cosC(scale(z, 2 * Math.PI));
  return div(num, den);
}
function cosC(z) {
  return c(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im));
}

// Derivatives Ψ^(k)(p), k = 0…9, by Cauchy's integral formula on a circle of radius R
// (trapezoid rule, nodes off the real axis so the removable singularities are never sampled).
const CAUCHY_R = 0.6;
const CAUCHY_K = 64;
const CAUCHY_NODES = Array.from({ length: CAUCHY_K }, (_, j) => (2 * Math.PI * (j + 0.5)) / CAUCHY_K);
function psiDerivatives(p) {
  const d = new Float64Array(10);
  for (const th of CAUCHY_NODES) {
    const f = psiComplex(c(p + CAUCHY_R * Math.cos(th), CAUCHY_R * Math.sin(th)));
    for (let k = 0; k < 10; k++) {
      // Re( f · e^{−ikθ} )
      d[k] += f.re * Math.cos(k * th) + f.im * Math.sin(k * th);
    }
  }
  for (let k = 0; k < 10; k++) d[k] *= factorial(k) / (CAUCHY_K * CAUCHY_R ** k);
  return d;
}

/**
 * Riemann–Siegel formula for Z(t), t > 0:
 *   Z(t) = 2 Σ_{n≤N} n^(−1/2) cos(θ(t) − t ln n) + (−1)^(N−1) (2π/t)^(1/4) Σ_{j=0}^{3} C_j(p) (2π/t)^(j/2)
 * with a = √(t/2π), N = ⌊a⌋, p = a − N, and (Gabcke / Edwards, "Riemann's Zeta Function", §7)
 *   C0 = Ψ,  C1 = −Ψ⁽³⁾/(96π²),  C2 = Ψ⁽²⁾/(64π²) + Ψ⁽⁶⁾/(18432π⁴),
 *   C3 = −Ψ⁽¹⁾/(64π²) − Ψ⁽⁵⁾/(3840π⁴) − Ψ⁽⁹⁾/(5308416π⁶).
 * Validated against Euler–Maclaurin in the tests rather than trusted.
 */
export function zRiemannSiegel(t) {
  if (!(t > 0)) throw new RangeError("zRiemannSiegel: needs t > 0");
  const a = Math.sqrt(t / (2 * Math.PI));
  const N = Math.floor(a);
  const p = a - N;
  const th = theta(t);
  let sum = 0;
  for (let n = 1; n <= N; n++) sum += Math.cos(th - t * Math.log(n)) / Math.sqrt(n);
  const d = psiDerivatives(p);
  const pi2 = Math.PI ** 2;
  const C0 = d[0];
  const C1 = -d[3] / (96 * pi2);
  const C2 = d[2] / (64 * pi2) + d[6] / (18432 * pi2 * pi2);
  const C3 = -d[1] / (64 * pi2) - d[5] / (3840 * pi2 * pi2) - d[9] / (5308416 * pi2 ** 3);
  const w = 1 / a; // (2π/t)^(1/2)
  const R = (C0 + w * (C1 + w * (C2 + w * C3))) * Math.sqrt(w);
  return 2 * sum + (N % 2 ? R : -R);
}

/** Hardy's Z(t) = e^(iθ(t)) ζ(1/2 + it): real, even in t, |Z(t)| = |ζ(1/2 + it)|. */
export function hardyZ(t) {
  const at = Math.abs(t);
  if (at >= RS_MIN_T) return zRiemannSiegel(at);
  const z = zetaEM(c(0.5, at));
  const th = theta(at);
  return Math.cos(th) * z.re - Math.sin(th) * z.im; // Re(e^{iθ} ζ)
}

/** ζ(1/2 + it) via Z(t) e^(−iθ(t)). */
export function zetaCritical(t) {
  const Z = hardyZ(t);
  const th = theta(t);
  return c(Z * Math.cos(th), -Z * Math.sin(th));
}
