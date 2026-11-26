// Facts quoted on continuation.html and the step 8 "Verify" list. If any fail, the page text is wrong
// and must be updated with it. Run: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { c, add, sub, mul, div, abs, rpow, conj, sin, exp, log, isClose } from "../js/math/complex.js";
import { zeta, gamma } from "../js/math/zeta.js";
import { partialSum } from "../visualizations/geometric-continuation.js";

const z = (re, im = 0) => zeta(c(re, im));
const GAMMA_E = 0.5772156649015329;

/** η(s) by averaging consecutive partial sums (fine for real s > 0 and modest |t|). */
function eta(s, N = 200000) {
  let re = 0, im = 0, prevRe = 0, prevIm = 0;
  for (let n = 1; n <= N + 1; n++) {
    prevRe = re;
    prevIm = im;
    const t = rpow(n, c(-s.re, -s.im));
    const sign = n % 2 ? 1 : -1;
    re += sign * t.re;
    im += sign * t.im;
  }
  return c((re + prevRe) / 2, (im + prevIm) / 2);
}

test("step 8 verify: at x = 0.5 the partial sums approach 2; at x = 2 they diverge while 1/(1 − x) = −1", () => {
  assert.deepEqual([1, 2, 3, 4].map((n) => partialSum(0.5, n)), [1, 1.5, 1.75, 1.875]);
  assert.equal(partialSum(0.5, 20).toFixed(6), "1.999998");
  assert.ok(Math.abs(partialSum(0.5, 60) - 2) < 1e-15);
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => partialSum(2, n)), [1, 3, 7, 15, 31]);
  assert.equal(partialSum(2, 20), 1048575);
  assert.equal(1 / (1 - 2), -1);
  assert.deepEqual([1, 2, 3, 4].map((n) => partialSum(-1, n)), [1, 0, 1, 0]);
});

test("η(1/2) ≈ 0.6049 and ζ(1/2) = η(1/2)/(1 − √2) ≈ −1.4604", () => {
  const e = eta(c(0.5));
  assert.equal(e.re.toFixed(4), "0.6049");
  assert.equal((e.re / (1 - Math.SQRT2)).toFixed(4), "-1.4604");
  assert.equal(z(0.5).re.toFixed(4), "-1.4604");
});

test("ζ(s) = η(s)/(1 − 2^(1−s)) in the strip, e.g. at 0.3 + 5i and 0.8 + 2i", () => {
  for (const s of [c(0.3, 5), c(0.8, 2), c(0.5, 14)]) {
    const viaEta = div(eta(s, 400000), sub(c(1), rpow(2, sub(c(1), s))));
    assert.ok(isClose(viaEta, zeta(s), 1e-5), `${s.re} + ${s.im}i`);
  }
});

test("η(1) = ln 2, and near s = 1, ζ(s) ≈ 1/(s − 1) + γ (residue 1)", () => {
  assert.ok(Math.abs(eta(c(1)).re - Math.LN2) < 1e-6);
  for (const h of [1e-3, -1e-3, 1e-4]) assert.ok(Math.abs(z(1 + h).re - (1 / h + GAMMA_E)) < 1e-3);
  assert.equal(z(1.001).re.toFixed(3), "1000.577");
});

test("η vanishes where 1 − 2^(1−s) does (s = 1 + 2πik/ln 2, k ≠ 0), so ζ stays finite there", () => {
  for (const k of [1, 2]) {
    const s = c(1, (2 * Math.PI * k) / Math.LN2);
    assert.ok(abs(sub(c(1), rpow(2, sub(c(1), s)))) < 1e-12);
    assert.ok(abs(eta(s, 400000)) < 1e-4, `k = ${k}`);
    assert.ok(Number.isFinite(abs(zeta(s))) && abs(zeta(s)) < 10);
  }
});

test("functional equation ζ(s) = 2^s π^(s−1) sin(πs/2) Γ(1−s) ζ(1−s), and ξ(s) = ξ(1 − s)", () => {
  const rhs = (s) => {
    const a = mul(rpow(2, s), rpow(Math.PI, sub(s, c(1))));
    return mul(mul(a, sin(mul(c(Math.PI / 2), s))), mul(gamma(sub(c(1), s)), zeta(sub(c(1), s))));
  };
  const xi = (s) =>
    mul(mul(mul(c(0.5), mul(s, sub(s, c(1)))), rpow(Math.PI, mul(c(-0.5), s))), mul(gamma(mul(c(0.5), s)), zeta(s)));
  for (const s of [c(0.3, 7), c(-1.5, 3), c(2.5, -4), c(0.5, 20)]) {
    assert.ok(isClose(zeta(s), rhs(s), 1e-9), `FE at ${s.re} + ${s.im}i`);
    assert.ok(isClose(xi(s), xi(sub(c(1), s)), 1e-9), `ξ at ${s.re} + ${s.im}i`);
  }
});

test("values quoted: ζ(0) = −1/2, ζ(−1) = −1/12, ζ(−2) = 0, ζ(−3) = 1/120, η(−1) = 1/4", () => {
  assert.ok(Math.abs(z(0).re + 0.5) < 1e-12);
  assert.ok(Math.abs(z(-1).re + 1 / 12) < 1e-12);
  assert.equal(z(-2).re, 0);
  assert.ok(Math.abs(z(-3).re - 1 / 120) < 1e-12);
  assert.ok(Math.abs((1 - 2 ** 2) * z(-1).re - 0.25) < 1e-12); // η(−1) = (1 − 2^2) ζ(−1)
});

test("step 8 verify (math): trivial zeros at −2, −4, −6 are simple sign changes; first zeros at ½ ± 14.1347i; ζ(s̄) = conj ζ(s)", () => {
  for (const n of [2, 4, 6]) assert.ok(z(-n - 0.01).re * z(-n + 0.01).re < 0, `−${n}`);
  for (const sign of [1, -1]) assert.ok(abs(z(0.5, sign * 14.134725141734693)) < 1e-9);
  for (const s of [c(-3, 7), c(0.5, 10), c(2, -5)]) assert.ok(isClose(zeta(conj(s)), conj(zeta(s)), 1e-12));
  // no zeros in a sweep of the negative real axis other than the even integers
  for (let x = -11.9; x < -0.05; x += 0.1) {
    const nearEven = Math.abs(x / 2 - Math.round(x / 2)) < 0.03;
    if (!nearEven) assert.ok(Math.abs(z(x).re) > 1e-6, `x = ${x}`);
  }
});

test("the page never states 1 + 2 + 3 + … = −1/12 as an equality", () => {
  const html = readFileSync(new URL("../continuation.html", import.meta.url), "utf8");
  const text = html.replace(/<[^>]+>/g, " ");
  assert.doesNotMatch(text, /\\cdots\s*=\s*-\s*\\tfrac1\{12\}/);
  assert.doesNotMatch(text, /(⋯|\.\.\.|…)\s*=\s*[−-]\s*1\/12/);
  // every mention of the sum next to −1/12 must come with "false" or "not" nearby
  for (const m of text.matchAll(/1 \+ 2 \+ 3 \+ 4 \+ ⋯/g)) {
    const around = text.slice(Math.max(0, m.index - 200), m.index + 250);
    if (/[−-]1\/12/.test(around)) assert.match(around, /false|not|no sum/, around);
  }
});
