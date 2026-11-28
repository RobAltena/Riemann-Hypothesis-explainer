// Tests for the maths behind visualizations/grid-warp.js. Run: node --test "tests/*.test.mjs"
// The claims checked here are the ones the captions and "about" texts make.
import { test } from "node:test";
import assert from "node:assert/strict";
import { c, abs, sub } from "../js/math/complex.js";
import { zeta } from "../js/math/zeta.js";
import { FUNCTIONS } from "../visualizations/grid-warp.js";

const ZETA_PARAMS = [1.1, 1.25, 1.5, 2].flatMap((sigmaMin) => [5, 10, 20].map((tMax) => ({ sigmaMin, tMax })));
const linePoints = (g, n = 60) => [
  ...g.xs.map((x) => Array.from({ length: n + 1 }, (_, i) => c(x, g.yRange[0] + ((g.yRange[1] - g.yRange[0]) * i) / n))),
  ...g.ys.map((y) => Array.from({ length: n + 1 }, (_, i) => c(g.xRange[0] + ((g.xRange[1] - g.xRange[0]) * i) / n, y))),
];

test("no grid line runs through a pole, and the square grids have their stated extent", () => {
  for (const [id, F] of Object.entries(FUNCTIONS)) {
    if (id.startsWith("zeta")) continue; // the ζ grids have their own tests
    const g = F.grid({});
    assert.deepEqual([g.xRange, g.yRange], [[-2.5, 2.5], [-2.5, 2.5]], id);
    for (const p of F.poles ?? []) {
      assert.ok(!g.xs.includes(p.re) && !g.ys.includes(p.im), `${id}: a line passes through the pole ${p.re}`);
    }
  }
});

test("the marked zeros really are zeros, and the marked poles really blow up", () => {
  for (const [id, F] of Object.entries(FUNCTIONS)) {
    if (typeof F.zeros === "function") continue; // full ζ: checked below, to the precision of its rounded zeros
    for (const z of F.zeros ?? []) assert.ok(abs(F.f(z)) < 1e-12, `${id}: f(${z.re}) ≠ 0`);
    for (const p of F.poles ?? []) assert.ok(abs(F.f(c(p.re + 1e-9, p.im))) > 1e8, `${id}: no pole at ${p.re}`);
  }
});

test("z²: vertical lines go to left-opening parabolas, horizontal ones to right-opening ones", () => {
  const f = FUNCTIONS.z2.f;
  for (const a of [0.5, 1.5, -2]) {
    for (const y of [-2, 0.3, 1.7]) {
      const w = f(c(a, y)); // u = a² − v²/(4a²)
      assert.ok(Math.abs(w.re - (a * a - (w.im * w.im) / (4 * a * a))) < 1e-12);
      const h = f(c(y, a)); // u = v²/(4a²) − a²
      assert.ok(Math.abs(h.re - ((h.im * h.im) / (4 * a * a) - a * a)) < 1e-12);
    }
    // x = a and x = −a land on the same parabola
    assert.ok(abs(sub(f(c(a, 1)), f(c(-a, -1)))) < 1e-12);
  }
});

test("1/z: lines that miss 0 go to circles through 0 (vertical: centre 1/(2a); horizontal: centre −i/(2b))", () => {
  const f = FUNCTIONS.inv.f;
  for (const a of FUNCTIONS.inv.grid({}).xs) {
    for (const y of [-2.5, -0.4, 0, 1.1, 2.5]) {
      assert.ok(Math.abs(abs(sub(f(c(a, y)), c(1 / (2 * a), 0))) - 1 / (2 * Math.abs(a))) < 1e-12);
      assert.ok(Math.abs(abs(sub(f(c(y, a)), c(0, -1 / (2 * a)))) - 1 / (2 * Math.abs(a))) < 1e-12);
    }
  }
});

test("(z − 1)/(z + 1) tends to 1 far away", () => {
  for (const z of [c(1e6, 0), c(0, -1e6), c(-7e5, 7e5)]) assert.ok(abs(sub(FUNCTIONS.mobius.f(z), c(1))) < 1e-5);
});

test("ζ grid stays in Re(s) > 1 for every setting the controls offer, with σ = 4 on the right", () => {
  for (const p of ZETA_PARAMS) {
    const g = FUNCTIONS.zeta.grid(p);
    assert.equal(g.xs[0], p.sigmaMin);
    assert.equal(g.xs.at(-1), 4);
    assert.ok(g.xs.every((x) => x > 1));
    assert.deepEqual(g.yRange, [-p.tMax, p.tMax]);
    assert.ok(g.ys.includes(0), "the real axis is one of the lines");
  }
});

test("ζ on the grid obeys the ring bound ζ(2σ)/ζ(σ) ≤ |ζ(σ+it)| ≤ ζ(σ), so the image avoids 0", () => {
  const g = FUNCTIONS.zeta.grid({ sigmaMin: 1.1, tMax: 20 });
  for (const sigma of g.xs) {
    const zs = zeta(c(sigma)).re, z2s = zeta(c(2 * sigma)).re;
    for (let t = -20; t <= 20; t += 0.37) {
      const m = abs(zeta(c(sigma, t)));
      assert.ok(m <= zs * (1 + 1e-9) && m >= (z2s / zs) * (1 - 1e-9), `σ=${sigma}, t=${t}: |ζ| = ${m}`);
    }
  }
});

test("ζ is real and above 1 on the real axis; ζ(2) = π²/6; mirror symmetry", () => {
  for (const s of [1.1, 1.5, 2, 3, 4]) {
    const z = zeta(c(s));
    assert.ok(Math.abs(z.im) < 1e-12 && z.re > 1);
  }
  assert.ok(Math.abs(zeta(c(2)).re - Math.PI ** 2 / 6) < 1e-12);
  const a = zeta(c(1.3, 7.2)), b = zeta(c(1.3, -7.2));
  assert.ok(Math.abs(a.re - b.re) < 1e-12 && Math.abs(a.im + b.im) < 1e-12);
});

test("full ζ: the grid avoids the pole, keeps the critical line and real axis, and its marked zeros are zeros", () => {
  const F = FUNCTIONS["zeta-full"];
  for (const tFull of [15, 30]) {
    const g = F.grid({ tFull });
    assert.ok(!g.xs.includes(1), "a vertical line through the pole");
    assert.ok(g.xs.includes(0.5) && g.ys.includes(0));
    const zeros = F.zeros({ tFull });
    assert.equal(zeros.length, tFull === 15 ? 4 : 8);
    for (const z of zeros) {
      assert.ok(z.re >= g.xRange[0] && z.re <= g.xRange[1] && Math.abs(z.im) <= tFull, `zero ${z.re}+${z.im}i outside the grid`);
      assert.ok(abs(zeta(z)) < 1e-5, `|ζ(${z.re}+${z.im}i)| = ${abs(zeta(z))}`);
    }
  }
});

test("every sampled image point away from a pole is finite", () => {
  for (const [id, F] of Object.entries(FUNCTIONS)) {
    const grids = id === "zeta" ? ZETA_PARAMS.map((p) => F.grid(p)) : id === "zeta-full" ? [F.grid({ tFull: 30 })] : [F.grid({})];
    const nearPole = (z) => (F.poles ?? []).some((p) => abs(sub(z, p)) < 1e-9);
    for (const g of grids) for (const line of linePoints(g, 20)) for (const z of line) {
      if (nearPole(z)) continue;
      const w = F.f(z);
      assert.ok(Number.isFinite(w.re) && Number.isFinite(w.im), `${id} at ${z.re}+${z.im}i`);
    }
  }
});
