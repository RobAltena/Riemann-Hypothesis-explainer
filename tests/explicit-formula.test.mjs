// js/math/explicit.js, the step 10 "Verify" list, and facts quoted on explicit-formula.html.
// Run: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { c, add, div, abs, rpow, scale } from "../js/math/complex.js";
import { zeta } from "../js/math/zeta.js";
import { chebyshevPsi, primePi, li, Li } from "../js/math/primes.js";
import { psiSmooth, pairCoefficients, zeroTerms, psiFromZeros } from "../js/math/explicit.js";

const zeros = JSON.parse(readFileSync(new URL("../data/zeros.json", import.meta.url), "utf8")).zeros;
const C = pairCoefficients(zeros.slice(0, 1000));
// grid over 2 ≤ x ≤ 100 that avoids the jumps (which sit at integers)
const grid = Array.from({ length: 9800 }, (_, k) => 2.005 + 0.01 * k);
const meanError = (n) => grid.reduce((s, x) => s + Math.abs(psiFromZeros(x, C, n) - chebyshevPsi(x)), 0) / grid.length;

test("a pair's closed form equals x^ρ/ρ + x^ρ̄/ρ̄ computed with complex arithmetic", () => {
  for (const g of [14.134725141734693, 21.02203963877155, 1000.5]) {
    for (const x of [2.5, 17, 99.9]) {
      const rho = c(0.5, g), rhoBar = c(0.5, -g);
      const direct = add(div(rpow(x, rho), rho), div(rpow(x, rhoBar), rhoBar));
      assert.ok(Math.abs(direct.im) < 1e-12);
      assert.ok(Math.abs(-direct.re - zeroTerms(x, pairCoefficients([g]))) < 1e-12, `γ = ${g}, x = ${x}`);
    }
  }
});

test("the trivial-zero term −½ ln(1 − x⁻²) equals Σ x^(−2n)/(2n), and ζ′(0)/ζ(0) = ln 2π", () => {
  for (const x of [1.5, 3, 10]) {
    let s = 0;
    for (let n = 1; n < 200; n++) s += x ** (-2 * n) / (2 * n);
    assert.ok(Math.abs(-0.5 * Math.log(1 - x ** -2) - s) < 1e-12);
  }
  // h = 1e−4: smaller steps amplify the ~2e−10 mismatch between the s < 0 and s ≥ 0 methods in zeta.js
  const h = 1e-4;
  const dz = (zeta(c(h)).re - zeta(c(-h)).re) / (2 * h);
  assert.ok(Math.abs(dz / zeta(c(0)).re - Math.log(2 * Math.PI)) < 1e-6);
});

test("step 10 verify: mean |error| over 2 ≤ x ≤ 100 falls from N = 10 to 100 to 1000 (1.20 → 0.75 → 0.29 → 0.07)", () => {
  const e = [0, 10, 100, 1000].map(meanError);
  assert.deepEqual(e.map((v) => v.toFixed(2)), ["1.20", "0.75", "0.29", "0.07"]);
  assert.ok(e[1] > e[2] && e[2] > e[3]);
});

test("step 10 verify: with N = 0 only the smooth term; with N = 1000 the jumps sit at prime powers", () => {
  for (const x of [5.5, 20.5, 77]) assert.equal(psiFromZeros(x, C, 0), psiSmooth(x));
  const jump = (x) => psiFromZeros(x + 0.1, C, 1000) - psiFromZeros(x - 0.1, C, 1000);
  assert.equal(jump(7).toFixed(2), "1.94"); // ln 7 = 1.946
  assert.equal(jump(8).toFixed(2), "0.68"); // ln 2 = 0.693, at 8 = 2³
  for (const x of [7, 8, 9, 11, 16, 25, 27, 32, 49]) assert.ok(jump(x) > 0.5, `prime power ${x}: ${jump(x)}`);
  for (const x of [10, 12, 14, 15, 18, 20, 21, 22, 24, 26]) assert.ok(Math.abs(jump(x)) < 0.15, `non-prime-power ${x}: ${jump(x)}`);
});

test("at a jump the formula gives the midpoint of the step", () => {
  const C10k = pairCoefficients(zeros);
  const mid = (chebyshevPsi(6.999) + chebyshevPsi(7)) / 2;
  assert.ok(Math.abs(psiFromZeros(7, C10k) - mid) < 0.05);
});

test("ψ(10) = 3 ln 2 + 2 ln 3 + ln 5 + ln 7 ≈ 7.83", () => {
  assert.equal(chebyshevPsi(10).toFixed(2), "7.83");
  assert.ok(Math.abs(chebyshevPsi(10) - (3 * Math.log(2) + 2 * Math.log(3) + Math.log(5) + Math.log(7))) < 1e-12);
});

test("sizes at x = 10^12: √x = 10^6; x^0.8 ≈ 4 billion, about 4,000 times more", () => {
  const x = 1e12;
  assert.equal(Math.sqrt(x), 1e6);
  assert.equal((x ** 0.8 / 1e9).toFixed(0), "4");
  assert.equal(Math.round(x ** 0.8 / x ** 0.5 / 1000), 4);
});

test("Schoenfeld's bound at 10^7 is about 2,028; li(10^7) − π(10^7) ≈ 339.4, Li − π ≈ 338.4; li − Li = 1.045", () => {
  const x = 1e7;
  assert.equal(Math.round((Math.sqrt(x) * Math.log(x)) / (8 * Math.PI)), 2028);
  assert.equal((li(x) - primePi(x)).toFixed(1), "339.4");
  assert.equal((Li(x) - primePi(x)).toFixed(1), "338.4");
  assert.equal((li(x) - Li(x)).toFixed(3), "1.045");
});

test("Riemann's R(10^7) ≈ 664,667.4 (Gram series) vs π = 664,579 and li ≈ 664,918.4", () => {
  const R = (x) => {
    const L = Math.log(x);
    let s = 1, t = 1;
    for (let k = 1; k < 200; k++) {
      t *= L / k;
      s += t / (k * zeta(c(k + 1)).re);
    }
    return s;
  };
  assert.equal(R(1e7).toFixed(1), "664667.4");
  assert.equal(primePi(1e7), 664579);
  assert.equal(li(1e7).toFixed(1), "664918.4");
});
