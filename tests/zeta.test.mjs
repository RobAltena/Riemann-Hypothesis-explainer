// Tests for js/math/zeta.js. Run: node --test "tests/*.test.mjs"
// Reference values: ζ(3) (Apéry's constant), ζ(1/2), ζ(i), and the first zeros of ζ on the critical
// line (Odlyzko's tables / LMFDB). Everything else is checked by identities or by comparing
// independent methods.
import { test } from "node:test";
import assert from "node:assert/strict";
import { c, ONE, add, sub, mul, div, scale, abs, conj, exp, log, rpow, sin, isClose, format } from "../js/math/complex.js";
import {
  zeta, zetaEM, zetaBorwein, theta, hardyZ, zRiemannSiegel, zetaCritical, loggamma, gamma, bernoulli2k, RS_MIN_T,
} from "../js/math/zeta.js";

function rng(seed = 2718) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng();
const uniform = (a, b) => a + (b - a) * rand();
const relErr = (a, b) => abs(sub(a, b)) / Math.max(1e-300, abs(b));
const close = (a, b, tol, msg = "") =>
  assert.ok(isClose(a, b, tol), `${msg}: expected ${format(b, 16)}, got ${format(a, 16)} (rel err ${relErr(a, b).toExponential(2)})`);

const FIRST_ZEROS = [14.134725141734693, 21.022039638771555, 25.010857580145688, 30.424876125859513, 32.935061587739189];

test("known values of ζ", () => {
  close(zeta(c(2)), c(Math.PI ** 2 / 6), 1e-14, "ζ(2)");
  close(zeta(c(4)), c(Math.PI ** 4 / 90), 1e-14, "ζ(4)");
  close(zeta(c(3)), c(1.2020569031595942), 1e-14, "ζ(3)");
  close(zeta(c(0)), c(-0.5), 1e-15, "ζ(0)");
  close(zeta(c(-1)), c(-1 / 12), 1e-14, "ζ(−1)");
  close(zeta(c(-3)), c(1 / 120), 1e-14, "ζ(−3)");
  close(zeta(c(0.5)), c(-1.4603545088095868), 1e-14, "ζ(1/2)");
  close(zeta(c(0, 1)), c(0.0033002236853241, -0.4181554491413217), 1e-12, "ζ(i)");
  close(zeta(c(60)), c(1 + 2 ** -60), 1e-15, "ζ(60)");
});

test("trivial zeros ζ(−2n) = 0", () => {
  for (const n of [1, 2, 3, 10, 50]) assert.deepEqual(zeta(c(-2 * n)), c(0, 0), `ζ(${-2 * n})`);
  // and near-zero just off them, via the general formula
  for (const n of [1, 2, 3]) assert.ok(abs(zeta(c(-2 * n + 1e-9))) < 1e-9);
});

test("pole at s = 1: (s − 1)ζ(s) → 1 and ζ(s) − 1/(s − 1) → γ", () => {
  assert.equal(zeta(c(1)).re, Infinity);
  for (const eps of [1e-3, 1e-6, c(0, 1e-6), c(-1e-6, 1e-6)]) {
    const s = add(ONE, typeof eps === "number" ? c(eps) : eps);
    const d = sub(s, ONE); // the s − 1 actually represented, not the intended one
    assert.ok(abs(sub(mul(d, zeta(s)), ONE)) < 2 * abs(d), `(s−1)ζ(s) at s = 1 + ${format(d)}`);
  }
  const s = add(ONE, c(1e-7));
  const g = sub(zeta(s), div(ONE, sub(s, ONE))).re;
  assert.ok(Math.abs(g - 0.5772156649015329) < 1e-7, `γ estimate ${g}`);
});

test("conjugate symmetry ζ(s̄) = conj ζ(s)", () => {
  for (let k = 0; k < 100; k++) {
    const s = c(uniform(-5, 5), uniform(0, 200));
    close(zeta(conj(s)), conj(zeta(s)), 1e-12, `s = ${format(s)}`);
  }
});

test("functional equation holds at 50 random points with |t| < 100 (both sides by Euler–Maclaurin)", () => {
  for (let k = 0; k < 50; k++) {
    const s = c(uniform(0.05, 0.95), uniform(-100, 100));
    const w = sub(ONE, s);
    // 2^s π^(s−1) sin(πs/2) Γ(1−s) ζ(1−s), computed directly (no log-space tricks)
    const rhs = mul(mul(mul(rpow(2, s), rpow(Math.PI, sub(s, ONE))), mul(sin(scale(s, Math.PI / 2)), gamma(w))), zetaEM(w));
    close(zetaEM(s), rhs, 1e-9, `s = ${format(s)}`);
  }
});

test("methods agree: Euler–Maclaurin vs Borwein for Re(s) > 0", () => {
  let worst = 0;
  for (let k = 0; k < 200; k++) {
    const s = c(uniform(0.1, 4), uniform(-150, 150));
    if (Math.abs(s.re - 1) < 0.05) continue; // Borwein's 1/(1 − 2^(1−s)) is ill-conditioned on Re(s) = 1
    worst = Math.max(worst, relErr(zetaEM(s), zetaBorwein(s)));
  }
  assert.ok(worst < 1e-11, `worst relative disagreement ${worst.toExponential(2)}`);
});

test("methods agree: functional equation vs direct Euler–Maclaurin for −3 < Re(s) < 0", () => {
  let worst = 0;
  for (let k = 0; k < 200; k++) {
    const s = c(uniform(-3, -0.01), uniform(-80, 80));
    worst = Math.max(worst, relErr(zeta(s), zetaEM(s)));
  }
  // Measured worst ≈ 2e−10: direct Euler–Maclaurin loses a little to cancellation when Re(s) < 0.
  assert.ok(worst < 1e-9, `worst relative disagreement ${worst.toExponential(2)}`);
});

test("functional equation path survives large |t| without overflow", () => {
  for (const t of [500, 1000, 5000]) {
    const v = zeta(c(-1, t));
    assert.ok(Number.isFinite(v.re) && Number.isFinite(v.im), `ζ(−1 + ${t}i) = ${format(v)}`);
    close(v, zetaEM(c(-1, t)), 1e-8, `ζ(−1 + ${t}i)`);
  }
});

test("Bernoulli table matches B_2k = (−1)^(k+1) 2 (2k)! ζ(2k) / (2π)^(2k)", () => {
  let fact = 1;
  for (let k = 1; k <= 15; k++) {
    fact *= (2 * k - 1) * (2 * k);
    let z = 0;
    for (let n = 1; n <= 2000; n++) z += n ** -(2 * k); // truncation error < 1e−17 for k ≥ 3
    if (k === 1) z = Math.PI ** 2 / 6;
    if (k === 2) z = Math.PI ** 4 / 90;
    const expected = ((k % 2 ? 2 : -2) * fact * z) / (2 * Math.PI) ** (2 * k);
    assert.ok(Math.abs(bernoulli2k(k) / expected - 1) < 1e-12, `B_${2 * k}`);
  }
});

test("gamma and loggamma", () => {
  close(gamma(c(5)), c(24), 1e-14, "Γ(5)");
  close(gamma(c(0.5)), c(Math.sqrt(Math.PI)), 1e-14, "Γ(1/2)");
  close(gamma(c(-0.5)), c(-2 * Math.sqrt(Math.PI)), 1e-14, "Γ(−1/2)");
  for (let k = 0; k < 100; k++) {
    const z = c(uniform(-5, 10), uniform(-30, 30));
    close(gamma(add(z, ONE)), mul(z, gamma(z)), 1e-11, `Γ(z+1) = zΓ(z) at ${format(z)}`);
    close(mul(gamma(z), gamma(sub(ONE, z))), div(c(Math.PI), sin(scale(z, Math.PI))), 1e-10, `reflection at ${format(z)}`);
  }
  // |Γ(it)|² = π / (t sinh πt)
  for (const t of [0.5, 1, 3, 10]) {
    assert.ok(Math.abs(abs(gamma(c(0, t))) ** 2 / (Math.PI / (t * Math.sinh(Math.PI * t))) - 1) < 1e-12, `|Γ(${t}i)|²`);
  }
  // loggamma is continuous (no 2π jumps) along a vertical line: d/dt Im lnΓ(1/4 + it) ≈ ln t,
  // so a step of 0.5 changes it by about 0.5·ln t; a branch jump would add 2π.
  let prev = loggamma(c(0.25, 0)).im;
  for (let t = 0.5; t < 500; t += 0.5) {
    const cur = loggamma(c(0.25, t)).im;
    assert.ok(Math.abs(cur - prev) < 0.5 * (Math.log(t + 1) + 2), `jump at t = ${t}`);
    prev = cur;
  }
  assert.throws(() => loggamma(c(-1, 2)), RangeError);
});

test("theta: odd, θ(0) = 0, matches its asymptotic series, and makes Z real", () => {
  assert.equal(theta(0), 0);
  for (const t of [1, 10, 100]) assert.equal(theta(-t), -theta(t));
  // The loggamma path and the asymptotic path agree where both are accurate.
  for (const t of [150, 200, 300]) {
    const viaGamma = loggamma(c(0.25, t / 2)).im - (t / 2) * Math.log(Math.PI);
    const asym = (t / 2) * Math.log(t / (2 * Math.PI)) - t / 2 - Math.PI / 8 + 1 / (48 * t) + 7 / (5760 * t ** 3);
    assert.ok(Math.abs(viaGamma - asym) < 1e-11, `t = ${t}: ${viaGamma} vs ${asym}`);
  }
  // e^(iθ) ζ(1/2 + it) is real
  for (let t = 0.5; t < RS_MIN_T; t += 3.7) {
    const v = mul(exp(c(0, theta(t))), zeta(c(0.5, t)));
    // e^(iθ) carries a rounding error of about eps·θ, and θ(2000) ≈ 5000
    assert.ok(Math.abs(v.im) < 1e-14 * Math.max(10, theta(t)) * Math.max(1, Math.abs(v.re)), `Im Z(${t}) = ${v.im}`);
  }
});

test("Z(t) changes sign at the first five zeros and nowhere else below t = 33", () => {
  for (const g of FIRST_ZEROS) {
    assert.ok(hardyZ(g - 1e-6) * hardyZ(g + 1e-6) < 0, `no sign change around ${g}`);
    assert.ok(Math.abs(hardyZ(g)) < 1e-9, `|Z(${g})| = ${Math.abs(hardyZ(g))}`);
    assert.ok(abs(zeta(c(0.5, g))) < 1e-9, `|ζ(1/2 + ${g}i)|`);
  }
  let changes = 0;
  let prev = hardyZ(0.01);
  for (let t = 0.02; t < 33; t += 0.01) {
    const cur = hardyZ(t);
    if (cur * prev < 0) changes++;
    prev = cur;
  }
  assert.equal(changes, 5);
  assert.equal(hardyZ(-20), hardyZ(20), "Z is even");
});

const zEM = (t) => mul(exp(c(0, theta(t))), zetaEM(c(0.5, t))).re;

test("Riemann–Siegel coefficients: error after C3 decays like t^(−9/4)", () => {
  // If any of C0…C3 were wrong, the error would decay like t^(−7/4) or slower and
  // error·t^(9/4) would grow with each doubling of t instead of staying flat.
  const scaled = [200, 400, 800, 1600, 3200].map((T) => {
    let worst = 0;
    for (let k = 0; k < 100; k++) {
      const t = T * (1 + k / 100);
      worst = Math.max(worst, Math.abs(zRiemannSiegel(t) - zEM(t)));
    }
    return worst * T ** 2.25;
  });
  const ratio = Math.max(...scaled) / Math.min(...scaled);
  assert.ok(ratio < 2, `error·t^(9/4) not flat: ${scaled.map((x) => x.toExponential(2)).join(", ")}`);
  assert.ok(Math.max(...scaled) < 0.05, `constant ${Math.max(...scaled)}`);
});

test("Riemann–Siegel agrees with Euler–Maclaurin for RS_MIN_T ≤ t ≤ 8000", () => {
  let worst = 0, worstT = 0;
  for (let k = 0; k < 200; k++) {
    const t = uniform(RS_MIN_T, 8000);
    const err = Math.abs(zRiemannSiegel(t) - zEM(t));
    if (err > worst) [worst, worstT] = [err, t];
  }
  assert.ok(worst < 2e-9, `worst |Z_RS − Z_EM| = ${worst.toExponential(2)} at t = ${worstT.toFixed(2)}`);
  // and right at the switch-over
  for (const t of [RS_MIN_T - 1e-9, RS_MIN_T]) assert.ok(Math.abs(hardyZ(t) - zEM(t)) < 2e-9);
});

test("zetaCritical(t) = ζ(1/2 + it)", () => {
  for (const t of [-50, 3, 14.1, 100, 250, 1000]) close(zetaCritical(t), zetaEM(c(0.5, t)), 1e-11, `t = ${t}`);
  for (const t of [2500, 4000]) assert.ok(abs(sub(zetaCritical(t), zetaEM(c(0.5, t)))) < 2e-9, `t = ${t}`);
});

test("performance: zeta() at |t| ≤ 100 averages under 1 ms; hardyZ(10^4) is fast", () => {
  const pts = Array.from({ length: 2000 }, () => c(uniform(-2, 3), uniform(-100, 100)));
  let t0 = performance.now();
  for (const s of pts) zeta(s);
  const perZeta = (performance.now() - t0) / pts.length;
  t0 = performance.now();
  for (let k = 0; k < 2000; k++) hardyZ(1e4 + k * 0.01);
  const perZ = (performance.now() - t0) / 2000;
  console.log(`# zeta(): ${perZeta.toFixed(4)} ms/call; hardyZ(1e4): ${perZ.toFixed(4)} ms/call`);
  assert.ok(perZeta < 1, `${perZeta} ms`);
  assert.ok(perZ < 1, `${perZ} ms`);
});
