// Facts quoted on zeros.html and the step 9 "Verify" list (the parts that don't need a browser).
// If any fail, the page text is wrong and must be updated with it. Run: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { c, abs, mul, exp } from "../js/math/complex.js";
import { zeta, hardyZ, theta } from "../js/math/zeta.js";
import { countUpTo, nearestIndex } from "../visualizations/lib/zeros-data.js";

const data = JSON.parse(readFileSync(new URL("../data/zeros.json", import.meta.url), "utf8"));
const zeros = data.zeros;
const smoothN = (T) => (T / (2 * Math.PI)) * Math.log(T / (2 * Math.PI * Math.E)) + 7 / 8;

test("first five zeros as quoted: 14.1347, 21.0220, 25.0109, 30.4249, 32.9351", () => {
  assert.deepEqual(zeros.slice(0, 5).map((g) => g.toFixed(4)), ["14.1347", "21.0220", "25.0109", "30.4249", "32.9351"]);
});

test("N(T) formula: 29.0 vs 29 zeros up to 100; 648.6 vs 649 up to 1,000", () => {
  assert.equal(smoothN(100).toFixed(1), "29.0");
  assert.equal(countUpTo(zeros, 100), 29);
  assert.equal(smoothN(1000).toFixed(1), "648.6");
  assert.equal(countUpTo(zeros, 1000), 649);
});

test("θ(T)/π + 1 matches the smooth formula (the 7/8 is 1 − 1/8)", () => {
  for (const T of [100, 1000, 5000]) assert.ok(Math.abs(theta(T) / Math.PI + 1 - smoothN(T)) < 1e-3, `T = ${T}`);
});

test("Z(t) is real with |Z(t)| = |ζ(½ + it)|", () => {
  for (const t of [3, 14, 50.5, 777.7]) {
    const v = mul(exp(c(0, theta(t))), zeta(c(0.5, t)));
    assert.ok(Math.abs(v.im) < 1e-9 * Math.max(1, abs(v)), `t = ${t}`);
    assert.ok(Math.abs(v.re - hardyZ(t)) < 1e-8);
  }
});

test("Lehmer's pair: zeros #6709 and #6710, 0.0377… apart near t ≈ 7005, with |Z| ≤ 0.004 between them", () => {
  const [a, b] = [zeros[6708], zeros[6709]];
  assert.equal(a.toFixed(4), "7005.0629");
  assert.equal(b.toFixed(4), "7005.1006");
  assert.equal((b - a).toFixed(3), "0.038");
  // between them Z is a tiny positive bump (the page says it "pokes above the axis", never above 0.004)
  let peak = -Infinity;
  for (let t = a + 1e-4; t < b; t += 1e-4) {
    const z = hardyZ(t);
    assert.ok(z > 0, `Z(${t}) = ${z}`);
    peak = Math.max(peak, z);
  }
  assert.ok(peak < 0.004 && peak > 0.003, `peak ${peak}`);
  // it is the closest pair in the table
  let min = Infinity;
  for (let i = 1; i < zeros.length; i++) min = Math.min(min, zeros[i] - zeros[i - 1]);
  assert.equal(min, b - a);
});

test("zeta-curve: σ = ½ passes through 0 near t ≈ 14.13; σ = 0.6 and 0.4 miss by about 0.08 before t = 20", () => {
  const closest = (s) => {
    let best = Infinity;
    for (let t = 0; t <= 20; t += 0.001) best = Math.min(best, abs(zeta(c(s, t))));
    return best;
  };
  assert.ok(abs(zeta(c(0.5, zeros[0]))) < 1e-9);
  assert.equal(closest(0.6).toFixed(2), "0.08");
  assert.equal(closest(0.4).toFixed(2), "0.08");
});

test("Riemann–Siegel needs about √(t/2π) = 40 terms at t = 10,000", () => {
  assert.equal(Math.round(Math.sqrt(10000 / (2 * Math.PI))), 40);
});

test("Gram's law first fails at the 126th Gram point; 824 of 10,001 exceptions (≈ 8%) in the table's run", () => {
  const gram = (n) => {
    let lo = 7, hi = 20000;
    for (let k = 0; k < 100; k++) { const m = (lo + hi) / 2; if (theta(m) < n * Math.PI) lo = m; else hi = m; }
    return lo;
  };
  for (let n = 0; n < 126; n++) assert.ok((-1) ** n * hardyZ(gram(n)) > 0, `g_${n}`);
  assert.ok(hardyZ(gram(126)) < 0);
  assert.equal(data.stats.badGramPoints, 824);
  assert.equal(data.stats.gramPoints, 10001);
  assert.equal(Math.round((100 * 824) / 10001), 8);
});

test("Platt–Trudgian: 12.36 trillion zeros up to height 3·10^12 is consistent with N(T)", () => {
  const T = 3000175332800;
  assert.ok(Math.abs(smoothN(T) - 12363153437138) / 12363153437138 < 1e-6);
});

test("the table ends at t ≈ 9877.78; nearestIndex finds zero #1 from t = 14.13", () => {
  assert.equal(zeros.at(-1).toFixed(2), "9877.78");
  assert.equal(nearestIndex(zeros, 14.13), 0);
  assert.equal(nearestIndex(zeros, 7005.07), 6708); // zero #6709
  assert.equal(nearestIndex(zeros, 7005.095), 6709); // zero #6710
});
