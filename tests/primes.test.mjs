// Tests for js/math/primes.js. Run: node --test "tests/*.test.mjs"
// Reference values: π(10^n) from OEIS A006880, Mertens M(10^n) from OEIS A002321 (b-file,
// fetched 2026-11-26), σ(1..12) from OEIS A000203.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  sieve, primesUpTo, primePiTable, primePi, mobiusTable, mobius, mertensTable, mertens, sigmaTable, sigma,
  factorize, isPrime, vonMangoldt, chebyshevPsi, li, Li, MAX_SIEVE,
} from "../js/math/primes.js";

// Independent brute-force helpers (deliberately not using primes.js).
const bruteIsPrime = (n) => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};
const bruteLambda = (n) => {
  if (n < 2) return 0;
  let p = 2;
  while (n % p) p++;
  while (n % p === 0) n /= p;
  return n === 1 ? Math.log(p) : 0;
};
const bruteSigma = (n) => {
  let s = 0;
  for (let d = 1; d <= n; d++) if (n % d === 0) s += d;
  return s;
};

test("primesUpTo and sieve", () => {
  assert.deepEqual(primesUpTo(30), [2, 3, 5, 7, 11, 13, 17, 19, 23, 29]);
  assert.deepEqual(primesUpTo(1), []);
  assert.deepEqual(primesUpTo(2), [2]);
  const s = sieve(10000);
  for (let n = 0; n <= 10000; n++) assert.equal(!!s[n], bruteIsPrime(n), `n = ${n}`);
});

test("π(10^n) matches OEIS A006880 for n ≤ 7", () => {
  const expected = [0, 4, 25, 168, 1229, 9592, 78498, 664579];
  const table = primePiTable(1e7);
  expected.forEach((v, n) => assert.equal(table[10 ** n], v, `table π(10^${n})`));
  expected.forEach((v, n) => assert.equal(primePi(10 ** n), v, `primePi(10^${n})`));
});

test("π(x) for non-integer x and small x", () => {
  assert.equal(primePi(0), 0);
  assert.equal(primePi(1.9), 0);
  assert.equal(primePi(2), 1);
  assert.equal(primePi(10.5), 4);
  assert.equal(primePi(100.999), 25);
});

test("μ(1..10) and the Möbius table agree with the single-value function", () => {
  assert.deepEqual([...mobiusTable(10)].slice(1), [1, -1, -1, 0, -1, 1, -1, 0, 0, 1]);
  const mu = mobiusTable(10000);
  for (let n = 1; n <= 10000; n++) assert.equal(mu[n], mobius(n), `μ(${n})`);
});

test("Mertens M(10^n) matches OEIS A002321", () => {
  const expected = { 1: 1, 10: -1, 100: 1, 1000: 2, 10000: -23 };
  const M = mertensTable(10000);
  for (const [x, v] of Object.entries(expected)) {
    assert.equal(M[x], v, `table M(${x})`);
    assert.equal(mertens(Number(x)), v, `mertens(${x})`);
  }
});

test("σ(n): OEIS A000203, primes, and table vs brute force", () => {
  assert.deepEqual([...sigmaTable(12)].slice(1), [1, 3, 4, 7, 6, 12, 8, 15, 13, 18, 12, 28]);
  assert.equal(sigma(12), 28);
  for (const p of primesUpTo(1000)) assert.equal(sigma(p), p + 1, `σ(${p})`);
  const s = sigmaTable(2000);
  for (let n = 1; n <= 2000; n++) {
    const b = bruteSigma(n);
    assert.equal(s[n], b, `table σ(${n})`);
    assert.equal(sigma(n), b, `σ(${n})`);
  }
});

test("factorize and isPrime", () => {
  assert.deepEqual(factorize(1), []);
  assert.deepEqual(factorize(360), [[2, 3], [3, 2], [5, 1]]);
  assert.deepEqual(factorize(9007199254740881), [[9007199254740881, 1]]); // largest prime < 2^53
  for (let n = 1; n <= 5000; n++) {
    assert.equal(factorize(n).reduce((a, [p, e]) => a * p ** e, 1), n);
    assert.equal(isPrime(n), bruteIsPrime(n));
  }
  assert.throws(() => factorize(0), RangeError);
  assert.throws(() => factorize(2.5), RangeError);
});

test("ψ(x) matches a brute-force Σ Λ(n) for x ≤ 1000", () => {
  let brute = 0;
  for (let n = 1; n <= 1000; n++) {
    brute += bruteLambda(n);
    assert.ok(Math.abs(vonMangoldt(n) - bruteLambda(n)) < 1e-15, `Λ(${n})`);
    assert.ok(Math.abs(chebyshevPsi(n) - brute) < 1e-9, `ψ(${n})`);
    assert.ok(Math.abs(chebyshevPsi(n + 0.5) - brute) < 1e-9, `ψ(${n}.5)`);
  }
  assert.equal(chebyshevPsi(1.5), 0);
});

test("ψ(x) ~ x (Prime Number Theorem sanity check)", () => {
  const x = 1e6;
  assert.ok(Math.abs(chebyshevPsi(x) / x - 1) < 0.01);
});

test("li(2) and li(10^6) match reference values", () => {
  // li(2) = 1.04516378011749278… (Ramanujan–Soldner related constant)
  assert.ok(Math.abs(li(2) - 1.0451637801174927) < 1e-14);
  // li(10^6) = 78627.549159…
  assert.ok(Math.abs(li(1e6) - 78627.549159) < 0.001);
  assert.ok(Math.abs(Li(1e6) - (78627.549159 - 1.0451637801174927)) < 0.001);
});

test("li(10^6) agrees with independent numerical integration of 1/ln t", () => {
  // Composite Simpson's rule for ∫₂^{10⁶} dt / ln t, on a log-spaced variable t = e^u (dt = e^u du).
  const a = Math.LN2, b = Math.log(1e6), N = 200000, h = (b - a) / N;
  const f = (u) => Math.exp(u) / u;
  let s = f(a) + f(b);
  for (let k = 1; k < N; k++) s += (k % 2 ? 4 : 2) * f(a + k * h);
  const integral = (s * h) / 3;
  assert.ok(Math.abs(Li(1e6) - integral) < 1e-6, `Li=${Li(1e6)} Simpson=${integral}`);
});

test("li below 1, and li' = 1/ln x", () => {
  assert.ok(Math.abs(li(0.5) - -0.3786710430610879) < 1e-12);
  assert.equal(li(1), -Infinity);
  for (const x of [1.5, 2, 10, 1000, 1e6]) {
    const h = x * 1e-6;
    const d = (li(x + h) - li(x - h)) / (2 * h);
    assert.ok(Math.abs(d * Math.log(x) - 1) < 1e-6, `li'(${x})`);
  }
  assert.throws(() => li(0), RangeError);
  assert.throws(() => li(-1), RangeError);
});

test("li(x) > π(x) for every integer 2 ≤ x ≤ 10^6; Li(x) > π(x) at x = 1000, 2000, …, 10^6", () => {
  const pi = primePiTable(1e6);
  for (let x = 2; x <= 1e6; x++) if (!(li(x) > pi[x])) assert.fail(`li(${x}) = ${li(x)} ≤ π(${x}) = ${pi[x]}`);
  for (let x = 1000; x <= 1e6; x += 1000) assert.ok(Li(x) > pi[x], `Li(${x}) ≤ π(${x})`);
  // Li is the better fit than x/ln x (and x/ln x undercounts).
  for (const x of [1e3, 1e4, 1e5, 1e6]) {
    assert.ok(Math.abs(Li(x) - pi[x]) < Math.abs(x / Math.log(x) - pi[x]), `x = ${x}`);
    assert.ok(x / Math.log(x) < pi[x]);
  }
});

test("range checks", () => {
  assert.throws(() => primePi(-1), RangeError);
  assert.throws(() => sieve(MAX_SIEVE + 1), RangeError);
  assert.throws(() => mertens(NaN), RangeError);
});

// ---------------------------------------------------------------- facts quoted on primes.html
// If any of these fail, the page text is wrong and must be updated with it.
test("primes.html: quoted counts, table and comparisons", () => {
  const pi = primePiTable(1e7);
  const inRange = (a, b) => pi[b] - pi[a - 1];
  assert.equal(inRange(1, 100), 25);
  assert.equal(inRange(1001, 1100), 16);
  assert.equal(inRange(1000001, 1000100), 6);
  // table: x / π(x) to 2 decimals
  const ratios = { 10: "2.50", 100: "4.00", 1000: "5.95", 1e4: "8.14", 1e5: "10.43", 1e6: "12.74", 1e7: "15.05" };
  for (const [x, r] of Object.entries(ratios)) assert.equal((x / pi[x]).toFixed(2), r, `x/π(x) at ${x}`);
  // "at 10 million Li overshoots by about 340, x/ln x undershoots by about 44,000"
  assert.ok(Math.abs(Li(1e7) - pi[1e7] - 340) < 5);
  assert.ok(Math.abs(pi[1e7] - 1e7 / Math.log(1e7) - 44000) < 500);
  // "x/(ln x)² alone is about 38,000 at 10^7"
  assert.ok(Math.abs(1e7 / Math.log(1e7) ** 2 - 38000) < 1000);
  // Legendre x/(ln x − 1.08366): closer than Li up to 100,000; Li ahead by 10^7
  const leg = (x) => x / (Math.log(x) - 1.08366);
  for (const x of [1e3, 1e4, 1e5]) assert.ok(Math.abs(leg(x) - pi[x]) < Math.abs(Li(x) - pi[x]), `Legendre at ${x}`);
  assert.ok(Math.abs(leg(1e7) - pi[1e7]) > Math.abs(Li(1e7) - pi[1e7]));
  // Chebyshev's upper constant fails at 100: 1.10555·100/ln 100 ≈ 24.0 < 25
  assert.equal((1.10555 * 100 / Math.log(100)).toFixed(1), "24.0");
  // Euclid example and the 5! run
  assert.deepEqual(factorize(2 * 3 * 5 * 7 * 11 * 13 + 1), [[59, 1], [509, 1]]);
  for (let k = 2; k <= 5; k++) assert.equal((120 + k) % k, 0);
});

test("primes.html: Li(x) > π(x) for every real x in [8, 10^7]; Li beats x/ln x for every x ≥ 227", () => {
  const pi = primePiTable(1e7);
  // π is constant on [n, n+1) and both Li and x/ln x are increasing there, so checking each
  // interval's endpoints covers every real x.
  assert.ok(Li(8) > pi[8]);
  for (let n = 8; n < 1e7; n++) {
    if (!(Li(n) > pi[n])) assert.fail(`Li(${n}) ≤ π(${n})`);
  }
  assert.ok(Li(7.5) < pi[7], "and it genuinely fails a little below 8 (Li crosses 4 near x ≈ 7.6)");
  for (let n = 227; n < 1e7; n++) {
    for (const x of [n, n + 0.999999]) {
      if (!(Math.abs(Li(x) - pi[n]) < Math.abs(x / Math.log(x) - pi[n]))) assert.fail(`x/ln x at least as close at ${x}`);
    }
  }
});
