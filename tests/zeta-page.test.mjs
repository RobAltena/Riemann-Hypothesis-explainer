// Facts quoted on zeta.html (and the step 6 "Verify" list). If any of these fail, the page text is
// wrong and must be updated with it. Run: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { c } from "../js/math/complex.js";
import { zeta } from "../js/math/zeta.js";
import { primesUpTo } from "../js/math/primes.js";

const z = (s) => zeta(c(s)).re;
const partial = (s, N) => {
  let t = 0;
  for (let n = N; n >= 1; n--) t += n ** -s;
  return t;
};
const eulerProduct = (s, P) => primesUpTo(P).reduce((acc, p) => acc / (1 - p ** -s), 1);
const GAMMA = 0.5772156649015329;

test("halving series: 20 terms reach 1.999998", () => {
  let t = 0;
  for (let k = 0; k < 20; k++) t += 2 ** -k;
  assert.equal(t.toFixed(6), "1.999998");
});

test("harmonic partial sums quoted: 2.93 (10), 7.49 (1,000), 14.39 (10^6), tracking ln N + γ", () => {
  assert.equal(partial(1, 10).toFixed(2), "2.93");
  assert.equal(partial(1, 1000).toFixed(2), "7.49");
  assert.equal(partial(1, 1e6).toFixed(2), "14.39");
  assert.ok(Math.abs(partial(1, 1e6) - (Math.log(1e6) + GAMMA)) < 1e-6);
});

test("step 6 verify: at s = 2 the partial sums settle on 1.6449…; at s = 1 they keep growing like ln N", () => {
  assert.ok(Math.abs(partial(2, 1e6) - Math.PI ** 2 / 6) < 1.1e-6);
  assert.equal(z(2).toFixed(4), "1.6449");
  // s = 1: each factor of 10 in N adds ≈ ln 10, with no sign of levelling off
  // (from N = 1000 on; at small N the 1/(2N) correction is still visible)
  const steps = [1e3, 1e4, 1e5, 1e6].map((N) => partial(1, N) - partial(1, N / 10));
  for (const d of steps) assert.ok(Math.abs(d - Math.LN10) < 0.01, `step ${d}`);
});

test("s = 1.1 converges to 10.58 but a million terms only reach 8.07", () => {
  assert.equal(z(1.1).toFixed(2), "10.58");
  assert.equal(partial(1.1, 1e6).toFixed(2), "8.07");
});

test("step 6 verify: at s = 2, sum (N = 1000) and product (primes ≤ 1000) vs π²/6", () => {
  // Corrected tolerances (see OUTLINE step 6): the product over the 168 primes is within 0.0003,
  // the sum of the first 1000 terms within 0.001 (it is 1.643935, so it differs in the 3rd decimal).
  const target = Math.PI ** 2 / 6;
  const sum = partial(2, 1000);
  const prod = eulerProduct(2, 1000);
  assert.equal(primesUpTo(1000).length, 168);
  assert.ok(target - sum < 0.001 && target - sum > 0, `sum ${sum}`);
  assert.ok(target - prod < 0.0003 && target - prod > 0, `product ${prod}`);
  assert.ok(prod > sum, "the product sits above the sum");
});

test("the partial product is always at least the partial sum (it covers every n ≤ N and more)", () => {
  for (const s of [1.2, 2, 3]) for (const N of [10, 100, 1000, 10000]) assert.ok(eulerProduct(s, N) >= partial(s, N));
});

test("table of ζ values and closed forms", () => {
  const table = { 1.1: "10.5844", 1.5: "2.6124", 2: "1.6449", 3: "1.2021", 4: "1.0823", 6: "1.0173" };
  for (const [s, v] of Object.entries(table)) assert.equal(z(Number(s)).toFixed(4), v, `ζ(${s})`);
  assert.ok(Math.abs(z(4) - Math.PI ** 4 / 90) < 1e-13);
  assert.ok(Math.abs(z(6) - Math.PI ** 6 / 945) < 1e-13);
  assert.equal(z(3).toFixed(7), "1.2020569");
  assert.equal((Math.PI ** 2 / 6).toFixed(10), "1.6449340668");
});

test("near s = 1: ζ(1.001) ≈ 1000.577 ≈ 1/(s − 1) + γ", () => {
  assert.equal(z(1.001).toFixed(3), "1000.577");
});

test("Bernoulli formula for ζ(2k) as printed on the page", () => {
  const B = { 1: 1 / 6, 2: -1 / 30, 3: 1 / 42 };
  const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));
  for (const k of [1, 2, 3]) {
    const formula = ((-1) ** (k + 1) * B[k] * (2 * Math.PI) ** (2 * k)) / (2 * fact(2 * k));
    assert.ok(Math.abs(formula - z(2 * k)) < 1e-13, `k = ${k}`);
  }
});

test("reciprocals of primes below a million add up to about 2.89 ≈ ln ln x + M", () => {
  const sum = primesUpTo(1e6).reduce((a, p) => a + 1 / p, 0);
  assert.equal(sum.toFixed(2), "2.89");
  assert.ok(Math.abs(sum - (Math.log(Math.log(1e6)) + 0.2614972128)) < 0.001);
});
