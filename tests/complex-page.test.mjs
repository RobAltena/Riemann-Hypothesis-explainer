// Facts quoted on complex.html, the step 7 "Verify" list, and the domain-colouring convention in
// visualizations/lib/domain-color.js. If any fail, the page text (or the legend) is wrong and must be
// updated with it. Run: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { c, add, sub, mul, div, abs, arg, rpow } from "../js/math/complex.js";
import { zeta } from "../js/math/zeta.js";
import { colorFor, lightness, hue, hueWinding, rgbHue, hslToRgb } from "../visualizations/lib/domain-color.js";

const chain = (s, N) => {
  let re = 0, im = 0;
  const neg = c(-s.re, -s.im);
  for (let n = 1; n <= N; n++) {
    const t = rpow(n, neg);
    re += t.re;
    im += t.im;
  }
  return c(re, im);
};
const deg = (z) => (arg(z) * 180) / Math.PI;

test("numbers in a plane: |3 + 2i| = √13 ≈ 3.61 at about 33.7°; (3 + 2i) + (1 − i) = 4 + i", () => {
  assert.equal(abs(c(3, 2)).toFixed(2), "3.61");
  assert.equal(deg(c(3, 2)).toFixed(1), "33.7");
  assert.deepEqual(add(c(3, 2), c(1, -1)), c(4, 1));
});

test("multiplication: i(3 + 2i) = −2 + 3i (a quarter turn), powers of i cycle, (1 + i)² = 2i", () => {
  const r = mul(c(0, 1), c(3, 2));
  assert.deepEqual([r.re, r.im], [-2, 3]);
  assert.ok(Math.abs(deg(r) - deg(c(3, 2)) - 90) < 1e-12);
  let p = c(1);
  const seen = [];
  for (let k = 1; k <= 5; k++) seen.push([(p = mul(p, c(0, 1))).re, p.im].map((x) => x + 0));
  assert.deepEqual(seen, [[0, 1], [-1, 0], [0, -1], [1, 0], [0, 1]]);
  const sq = mul(c(1, 1), c(1, 1));
  assert.deepEqual([sq.re, sq.im], [0, 2]);
});

test("2^−(2+3i): length 0.25, turned clockwise by 3 ln 2 ≈ 2.08 rad ≈ 119°, ≈ −0.122 − 0.218i", () => {
  const t = rpow(2, c(-2, -3));
  assert.ok(Math.abs(abs(t) - 0.25) < 1e-15);
  assert.equal((3 * Math.LN2).toFixed(2), "2.08");
  assert.equal(((3 * Math.LN2 * 180) / Math.PI).toFixed(0), "119");
  assert.equal(deg(t).toFixed(0), "-119");
  assert.equal(t.re.toFixed(3), "-0.122");
  assert.equal(t.im.toFixed(3), "-0.218");
});

test("ζ(2 + 3i) ≈ 0.7980 − 0.1137i; 100 terms within 0.004, 1,000 within 0.0004", () => {
  const z = zeta(c(2, 3));
  assert.equal(z.re.toFixed(4), "0.7980");
  assert.equal(z.im.toFixed(4), "-0.1137");
  assert.ok(abs(sub(chain(c(2, 3), 100), z)) < 0.004);
  assert.ok(abs(sub(chain(c(2, 3), 1000), z)) < 0.0004);
});

test("step 7 verify: the chain at s = 2 lands on 1.645 + 0i; at s = 2 + 3i it matches zeta.js to 3 decimals", () => {
  const tip2 = chain(c(2), 1e5);
  assert.equal(tip2.re.toFixed(3), "1.645");
  assert.equal(tip2.im, 0);
  const tip = chain(c(2, 3), 1e5);
  const z = zeta(c(2, 3));
  assert.equal(tip.re.toFixed(3), z.re.toFixed(3));
  assert.equal(tip.im.toFixed(3), z.im.toFixed(3));
});

test("on σ = 1 the tail N^(1−s)/(1−s) has size 1/|t|, so the partial sums keep circling", () => {
  const s = c(1, 5);
  const z = zeta(s);
  for (const N of [1e3, 1e4]) {
    const gap = abs(sub(chain(s, N), z));
    assert.ok(Math.abs(gap - 1 / 5) < 1e-3, `N = ${N}: ${gap}`);
  }
});

test("domain colouring convention: red = positive real, yellow-green = +i, cyan = negative real, violet = −i", () => {
  assert.deepEqual(colorFor(1, 0), [255, 0, 0]);
  assert.equal(hue(0, 1), 90);
  assert.equal(hue(-1, 0), 180);
  assert.equal(hue(0, -1), 270);
  assert.deepEqual(colorFor(-1, 0), [0, 255, 255]);
  const up = colorFor(0, 1); // hue 90: more green than red, no blue
  assert.ok(up[1] > up[0] && up[0] > 100 && up[2] === 0, `${up}`);
  const down = colorFor(0, -1); // hue 270: blue + red, no green
  assert.ok(down[2] > down[0] && down[0] > 100 && down[1] === 0, `${down}`);
});

test("domain colouring convention: black at 0, full colour at size 1, white towards infinity", () => {
  assert.deepEqual(colorFor(0, 0), [0, 0, 0]);
  assert.equal(lightness(1), 0.5);
  assert.ok(Math.max(...colorFor(1e-3, 1e-3)) < 2);
  assert.ok(Math.min(...colorFor(1e4, -3e4)) > 253);
  assert.deepEqual(colorFor(Infinity, 0), [255, 255, 255]);
  assert.deepEqual(colorFor(NaN, NaN), [255, 255, 255]);
  // brightness only grows with size, at a fixed angle
  let prev = -1;
  for (const m of [0, 0.1, 0.5, 1, 2, 10, 100]) {
    const l = lightness(m);
    assert.ok(l > prev);
    prev = l;
  }
});

test("hue read back from a colour matches the angle it encodes (so pixel tests are meaningful)", () => {
  for (let h = 0; h < 360; h += 15) {
    const back = rgbHue(hslToRgb(h, 0.5));
    const d = Math.abs(((back - h + 540) % 360) - 180);
    assert.ok(d < 1, `hue ${h} read back as ${back}`);
  }
});

const loop = (f, z0, r, k = 72) =>
  Array.from({ length: k }, (_, j) => {
    const w = f(add(z0, c(r * Math.cos((2 * Math.PI * j) / k), r * Math.sin((2 * Math.PI * j) / k))));
    return colorFor(w.re, w.im);
  });

test("step 7 verify: z² − 1 has zeros at ±1, each one colour cycle; 1/z's pole reverses it; z² cycles twice", () => {
  const f = (z) => sub(mul(z, z), c(1));
  assert.equal(hueWinding(loop(f, c(1), 0.3)), 1);
  assert.equal(hueWinding(loop(f, c(-1), 0.3)), 1);
  assert.equal(hueWinding(loop(f, c(0), 2)), 2); // a loop round both zeros
  assert.equal(hueWinding(loop((z) => div(c(1), z), c(0), 0.5)), -1);
  assert.equal(hueWinding(loop((z) => mul(z, z), c(0), 0.5)), 2);
  const mob = (z) => div(sub(z, c(1)), add(z, c(1)));
  assert.equal(hueWinding(loop(mob, c(1), 0.3)), 1);
  assert.equal(hueWinding(loop(mob, c(-1), 0.3)), -1);
});
