// Tests for js/math/complex.js. Run: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  c, I, ONE, add, sub, mul, div, inv, neg, conj, scale, abs, abs2, arg, exp, log, pow, rpow, sqrt,
  sin, cos, fromPolar, isClose, format,
} from "../js/math/complex.js";

// Deterministic pseudo-random numbers so failures are reproducible.
function rng(seed = 12345) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng();
const randomZ = (r = 10) => c((rand() * 2 - 1) * r, (rand() * 2 - 1) * r);
const randoms = (n, r) => Array.from({ length: n }, () => randomZ(r));

const close = (a, b, tol = 1e-12, msg = "") =>
  assert.ok(isClose(a, b, tol), `${msg} expected ${format(b, 15)}, got ${format(a, 15)}`);

test("Euler's identity: e^{iπ} = −1", () => {
  close(exp(c(0, Math.PI)), c(-1, 0), 1e-15);
});

test("field operations are consistent", () => {
  for (const [a, b] of randoms(200).map((z) => [z, randomZ()])) {
    close(sub(add(a, b), b), a, 1e-12, "(a+b)−b");
    close(mul(div(a, b), b), a, 1e-12, "(a/b)·b");
    close(mul(a, inv(a)), ONE, 1e-12, "a·(1/a)");
    close(add(a, neg(a)), c(0), 1e-15, "a + (−a)");
    close(mul(a, conj(a)), c(abs2(a)), 1e-12, "a·ā = |a|²");
    close(scale(a, 2), add(a, a), 1e-15, "2a");
  }
  close(mul(I, I), c(-1), 0, "i² = −1");
});

test("|zw| = |z||w| and |z/w| = |z|/|w|", () => {
  for (const [a, b] of randoms(200).map((z) => [z, randomZ()])) {
    assert.ok(Math.abs(abs(mul(a, b)) - abs(a) * abs(b)) <= 1e-12 * abs(a) * abs(b));
    assert.ok(Math.abs(abs(div(a, b)) - abs(a) / abs(b)) <= 1e-12 * (abs(a) / abs(b)));
  }
});

test("division and abs don't overflow or underflow", () => {
  close(div(c(1e300, 1e300), c(1e300, 1e300)), ONE, 1e-15);
  close(div(c(1e-300, 2e-300), c(1e-300, 0)), c(1, 2), 1e-15);
  assert.equal(abs(c(3e300, 4e300)), 5e300);
});

test("arg is in (−π, π], with −0 on the cut treated as +0", () => {
  assert.equal(arg(c(-1, 0)), Math.PI);
  assert.equal(arg(c(-1, -0)), Math.PI);
  assert.equal(arg(c(-1, -1e-300)), -Math.PI, "just below the cut: true value rounds to −π");
  assert.ok(arg(c(-1, -1e-3)) < -3.14);
  assert.equal(arg(c(0, 1)), Math.PI / 2);
  assert.equal(arg(c(0, -1)), -Math.PI / 2);
  for (const z of randoms(500)) {
    const t = arg(z);
    assert.ok(t > -Math.PI && t <= Math.PI);
  }
});

test("exp(log z) = z, and log(exp z) = z when Im z ∈ (−π, π]", () => {
  for (const z of randoms(300, 50)) close(exp(log(z)), z, 1e-12, "exp(log z)");
  for (const z of randoms(300, 3)) close(log(exp(z)), z, 1e-12, "log(exp z)");
  close(log(c(-1)), c(0, Math.PI), 1e-15, "log(−1) = iπ");
  assert.equal(log(c(0)).re, -Infinity);
});

test("exp(a + b) = exp(a)·exp(b); fromPolar inverts abs/arg", () => {
  for (const [a, b] of randoms(200, 5).map((z) => [z, randomZ(5)])) close(exp(add(a, b)), mul(exp(a), exp(b)), 1e-12);
  for (const z of randoms(200)) close(fromPolar(abs(z), arg(z)), z, 1e-12);
});

test("principal powers", () => {
  close(pow(I, I), c(Math.exp(-Math.PI / 2)), 1e-15, "i^i");
  close(pow(c(-1), c(0.5)), I, 1e-15, "(−1)^(1/2)");
  close(pow(c(2), c(10)), c(1024), 1e-14, "2^10");
  close(pow(c(1, 1), c(2)), c(0, 2), 1e-14, "(1+i)²");
  for (const z of randoms(200)) {
    close(pow(z, c(2)), mul(z, z), 1e-12, "z²");
    close(pow(z, c(-1)), inv(z), 1e-12, "z^−1");
  }
});

test("powers of zero", () => {
  assert.deepEqual(pow(c(0), c(0)), c(1, 0));
  assert.deepEqual(pow(c(0), c(2, 5)), c(0, 0));
  assert.ok(Number.isNaN(pow(c(0), c(-1)).re));
  assert.ok(Number.isNaN(pow(c(0), c(0, 1)).re));
});

test("branch cuts: (z^a)^b vs z^(ab)", () => {
  // Fails in general: ((−1)²)^(1/2) = 1, but (−1)^1 = −1.
  close(pow(pow(c(-1), c(2)), c(0.5)), c(1), 1e-15);
  close(pow(c(-1), c(1)), c(-1), 1e-15);
  // Holds for real z > 0 and real a, any complex b.
  for (let k = 0; k < 200; k++) {
    const z = c(rand() * 20 + 0.01);
    const a = c(rand() * 6 - 3);
    const b = randomZ(3);
    close(pow(pow(z, a), b), pow(z, mul(a, b)), 1e-10, "(z^a)^b, z > 0, a real");
  }
  // Can fail for real z > 0 with complex a: here Im(a·ln z) = 4 leaves (−π, π].
  const z = c(Math.E), a = c(0, 4), b = c(0.5);
  assert.ok(!isClose(pow(pow(z, a), b), pow(z, mul(a, b)), 1e-6));
});

test("rpow(x, w) agrees with pow for real x > 0 (as used for n^(−s))", () => {
  for (let n = 1; n <= 200; n++) {
    const w = randomZ(20);
    close(rpow(n, w), pow(c(n), w), 1e-12, `${n}^w`);
  }
});

test("sqrt is the principal root and matches pow(z, 1/2)", () => {
  close(sqrt(c(-1)), I, 0);
  close(sqrt(c(-1, -0)), I, 0, "sqrt on the cut with −0");
  close(sqrt(c(-4, -1e-300)), c(0, -2), 1e-15, "just below the cut");
  close(sqrt(c(4)), c(2), 0);
  for (const z of randoms(300)) {
    const r = sqrt(z);
    close(mul(r, r), z, 1e-12, "sqrt(z)²");
    assert.ok(r.re >= 0);
    close(r, pow(z, c(0.5)), 1e-12, "sqrt vs pow");
  }
});

test("sin and cos", () => {
  for (const z of randoms(200, 5)) {
    close(add(mul(sin(z), sin(z)), mul(cos(z), cos(z))), ONE, 1e-10, "sin² + cos²");
    const eiz = exp(mul(I, z));
    close(eiz, add(cos(z), mul(I, sin(z))), 1e-11, "e^{iz} = cos z + i sin z");
  }
  close(sin(c(0, 1)), c(0, Math.sinh(1)), 1e-15, "sin(i) = i sinh 1");
});

test("format", () => {
  assert.equal(format(c(0.5, 14.134725)), "0.5 + 14.1347i");
  assert.equal(format(c(0.5, -14.134725)), "0.5 − 14.1347i");
  assert.equal(format(c(2, 0)), "2");
  assert.equal(format(c(0, -1)), "−1i");
});
