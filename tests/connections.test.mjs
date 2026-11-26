// js/math/spacing.js, js/math/curves.js and facts quoted on connections.html (the step 13 "Verify" list).
// Run: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spacings, pairDifferences, mean, wignerGUE, poissonSpacing, montgomery, integrate, densityHistogram } from "../js/math/spacing.js";
import { countPoints } from "../js/math/curves.js";
import { primesUpTo } from "../js/math/primes.js";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const page = read("connections.html").replace(/\s+/g, " ");
const zeros = JSON.parse(read("data/zeros.json")).zeros;

test("step 13 verify: normalized spacings have mean in [0.95, 1.05] for every range the figure offers", () => {
  for (const [a, b] of [[0, 1000], [0, 10000], [5000, 10000]]) {
    const m = mean(spacings(zeros, a, b));
    assert.ok(m >= 0.95 && m <= 1.05, `zeros ${a + 1}–${b}: mean ${m}`);
  }
});

test("step 13 verify: the prediction curves integrate to 1 (spacing densities)", () => {
  assert.ok(Math.abs(integrate(wignerGUE, 0, 10) - 1) < 1e-9);
  assert.ok(Math.abs(integrate(poissonSpacing, 0, 60) - 1) < 1e-6);
  // and the Wigner surmise has mean 1, like the normalized data
  assert.ok(Math.abs(integrate((s) => s * wignerGUE(s), 0, 10) - 1) < 1e-9);
  // the histogram is a density too: its area is the share of values in range
  const s = spacings(zeros);
  const h = densityHistogram(s, 3, 30);
  assert.ok(Math.abs(h.reduce((t, v) => t + v * 0.1, 0) - s.filter((v) => v < 3).length / s.length) < 1e-12);
});

test("Montgomery's function: 0 at 0, tends to 1, average 0.226 on [0, 0.5]", () => {
  assert.equal(montgomery(0), 0);
  assert.ok(Math.abs(montgomery(10.5) - 1) < 0.01);
  assert.equal((integrate(montgomery, 1e-9, 0.5) / 0.5).toFixed(3), "0.226");
});

test("step 13 verify: the caption says the GUE curve (Wigner surmise) is an approximation", () => {
  const caption = page.match(/<figure class="viz" data-viz="zero-spacing"[\s\S]*?<\/figure>/)[0];
  assert.match(caption, /Wigner surmise/);
  assert.match(caption, /an approximation/);
});

test("spacing statistics quoted on the page", () => {
  const s = spacings(zeros);
  const small = s.filter((v) => v < 0.25).length / s.length;
  assert.equal((100 * small).toFixed(2), "0.96");
  assert.equal((100 * integrate(wignerGUE, 0, 0.25)).toFixed(1), "1.6");
  assert.equal((100 * (1 - Math.exp(-0.25))).toFixed(1), "22.1");
  let mi = 0;
  for (let i = 1; i < s.length; i++) if (s[i] < s[mi]) mi = i;
  assert.equal(mi + 1, 6709); // Lehmer's pair: zeros 6,709 and 6,710
  assert.equal(s[mi].toFixed(3), "0.042");
  assert.ok(page.includes("0.96% of gaps are smaller than 0.25, against 1.6% for the surmise and 22.1% for random points"));
  assert.ok(page.includes("The smallest gap, 0.042, is Lehmer's pair, zeros 6,709 and 6,710"));
  assert.ok(pairDifferences(zeros, 0, 1000).length > 2000);
});

test("point counts in the table match the computation, and Hasse's bound holds for every p < 10^5", () => {
  const rows = [[5, 9], [7, 5], [101, 105], [1009, 1034], [10007, 10065], [1000003, 1000727]];
  const fmt = (n) => n.toLocaleString("en-US");
  for (const [p, n] of rows) {
    assert.equal(countPoints(1, 1, p), n, `p = ${p}`);
    const miss = p + 1 - n;
    const row = `<tr><td>${fmt(p)}</td><td>${fmt(n)}</td><td>${miss < 0 ? "−" + -miss : miss}</td><td>${fmt(Number((2 * Math.sqrt(p)).toFixed(1)))}${Number.isInteger(Number((2 * Math.sqrt(p)).toFixed(1))) ? ".0" : ""}</td></tr>`;
    assert.ok(page.includes(row), `table row for p = ${p}: ${row}`);
  }
  let worst = 0, at = 0;
  for (const p of primesUpTo(1e5)) {
    if (p === 2 || p === 31) continue; // 2 and 31 divide the discriminant −16·31
    const r = Math.abs(p + 1 - countPoints(1, 1, p)) / (2 * Math.sqrt(p));
    assert.ok(r <= 1, `Hasse's bound fails at p = ${p}?`);
    if (r > worst) [worst, at] = [r, p];
  }
  assert.equal(at, 14051);
  assert.equal((100 * worst).toFixed(2), "99.97");
  assert.ok(page.includes("at \\(p = 14{,}051\\) this curve misses by 99.97%"));
});

test("speculative programmes are labelled; Hilbert–Pólya attribution flagged as uncertain", () => {
  assert.ok(page.includes("<strong>This is speculation.</strong>"));
  assert.ok(page.includes("Go deeper: Berry–Keating (speculative)"));
  assert.ok(page.includes("the name is uncertain history") && page.includes("Neither Hilbert nor Pólya published it"));
});

test("the page carries the status note word for word, and every source it cites exists", () => {
  const note = read("zeros.html").match(/<p class="status-note">[\s\S]*?<\/p>/)[0].replace(/\s+/g, " ");
  assert.ok(page.includes(note));
  const resources = read("resources.html");
  for (const [, id] of page.matchAll(/resources\.html#(src-[\w-]+)/g)) assert.ok(resources.includes(`id="${id}"`), id);
  for (const id of ["src-montgomery-1973", "src-ias-2013", "src-odlyzko-1987", "src-polya-odlyzko", "src-berry-keating-1999", "src-deligne-1974", "src-milne-2016"]) {
    assert.ok(page.includes(`resources.html#${id}`), id);
  }
});
