// js/math/criteria.js (Robin and Lagarias), the Mertens values, and facts quoted on why-it-matters.html
// (the step 12 "Verify" list). Run: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sigmaTable, sigma, mertens, mertensTable, mobius } from "../js/math/primes.js";
import { E_GAMMA, ROBIN_LAST, robinRatio, robinScan, harmonic, lagariasBound } from "../js/math/criteria.js";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const page = read("why-it-matters.html").replace(/\s+/g, " ");
const AS_OF = "26 November 2026";

const sig = sigmaTable(1e6);

test("e^γ ≈ 1.7810724", () => {
  assert.equal(E_GAMMA.toFixed(7), "1.7810724");
});

test("step 12 verify: no n with 5041 ≤ n ≤ 10^5 violates Robin's inequality", () => {
  for (let n = ROBIN_LAST + 1; n <= 1e5; n++) {
    assert.ok(sig[n] < E_GAMMA * n * Math.log(Math.log(n)), `n = ${n} violates Robin's inequality`);
  }
  // and the margin is never so small that floating point could decide it (closest is ~0.0016 at small n)
  let margin = Infinity;
  for (let n = 3; n <= 1e5; n++) margin = Math.min(margin, Math.abs(robinRatio(n, sig[n]) - E_GAMMA));
  assert.ok(margin > 1e-3);
});

test("exactly the 26 numbers quoted on the page break Robin's inequality for 3 ≤ n ≤ 10^6; 5040 is the last", () => {
  const quoted = [3, 4, 5, 6, 8, 9, 10, 12, 16, 18, 20, 24, 30, 36, 48, 60, 72, 84, 120, 180, 240, 360, 720, 840, 2520, 5040];
  const { violations, closest } = robinScan(1e6, sig);
  assert.deepEqual(violations, quoted);
  assert.ok(page.includes(quoted.slice(0, -1).join(", ") + " and 5040"));
  assert.ok(page.includes("fails 26 times"));
  // the closest approach above 5040, quoted in the caption
  assert.equal(closest.n, 10080);
  assert.equal(closest.ratio.toFixed(4), "1.7558");
  assert.ok(page.includes("\\(n = 10{,}080\\), at about 1.7558"));
});

test("5040: σ = 19,344 and ratio 1.7910 as quoted", () => {
  assert.equal(sigma(5040), 19344);
  assert.equal(sig[5040], 19344);
  assert.equal(robinRatio(5040, 19344).toFixed(4), "1.7910");
  assert.ok(page.includes("\\sigma(5040) = 19{,}344") && page.includes("about 1.7910"));
  assert.equal(sigma(12), 28);
});

test("Lagarias's inequality holds for n ≤ 10^5, with equality only at n = 1", () => {
  let H = 0;
  for (let n = 1; n <= 1e5; n++) {
    H += 1 / n;
    const rhs = lagariasBound(H);
    if (n === 1) assert.equal(sig[1], rhs);
    else assert.ok(sig[n] < rhs, `n = ${n}`);
  }
  assert.equal(harmonic(4), 1 + 1 / 2 + 1 / 3 + 1 / 4);
});

test("Mertens values quoted on the page", () => {
  const M = mertensTable(1e7);
  assert.deepEqual([...M.slice(1, 11)], [1, 0, -1, -1, -2, -1, -2, -2, -2, -1]);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(mobius), [1, -1, -1, 0, -1, 1, -1, 0, 0, 1]);
  assert.equal(mertens(1000), 2);
  assert.equal(M[1e6], 212);
  assert.equal(M[1e7], 1037);
  assert.ok(page.includes("\\(M(1000) = 2\\), \\(M(10^6) = 212\\),") && page.includes("\\(M(10^7) = 1037\\)"));
  // "well inside the curves" up to 10^7: |M(x)| < √x/2 from x = 1000 on
  for (let x = 1000; x <= 1e7; x++) assert.ok(Math.abs(M[x]) < 0.5 * Math.sqrt(x), `x = ${x}`);
});

test("numbers quoted in the text: Schoenfeld at 10^12, π(10^12), 2(ln 10^100)^2, the 10^94 crossover", () => {
  const sch = (x) => (Math.sqrt(x) * Math.log(x)) / (8 * Math.PI);
  assert.equal((sch(1e12) / 1e6).toFixed(1), "1.1");
  assert.ok(37607912018 / sch(1e12) > 30000);
  assert.equal(Math.round(2 * Math.log(1e100) ** 2), 106038);
  // x^0.025 < ln x for 3 ≤ x ≲ 2·10^93 (10^93.28), and not beyond
  const below = (x10) => 0.025 * x10 * Math.LN10 < Math.log(x10 * Math.LN10); // x = 10^x10
  for (let e = Math.log10(3); e < 93.25; e += 0.25) assert.ok(below(e), `10^${e}`);
  assert.ok(!below(93.31) && !below(200));
  assert.ok(page.includes("from 3 up to about \\(2 \\times 10^{93}\\)"));
});

test("step 12 verify: the Mertens conjecture (disproved) is distinguished from the RH-equivalent bound", () => {
  assert.match(page, /Not to be confused with the Mertens conjecture/);
  assert.ok(page.includes("<strong>false</strong>") && page.includes("1.06") && page.includes("-1.009"));
  assert.ok(page.includes("x^{1/2 + \\varepsilon}"));
});

test("step 12 verify: the page carries the status note word for word", () => {
  const note = read("zeros.html").match(/<p class="status-note">[\s\S]*?<\/p>/)[0].replace(/\s+/g, " ");
  assert.ok(note.includes(`Status as of ${AS_OF}`));
  assert.ok(page.includes(note), "why-it-matters.html must carry the same status note as zeros.html");
});

test("every claim on the page is cited", () => {
  for (const id of ["src-littlewood-1912", "src-odlyzko-te-riele-1985", "src-mertens-1897", "src-gronwall-1913", "src-robin-1984",
    "src-lagarias-2002", "src-cramer-1920", "src-baker-harman-pintz", "src-miller-1976", "src-bach-1990", "src-rabin-1980", "src-aks",
    "src-hooley-1967", "src-detz-1997", "src-helfgott-2013", "src-amit-2021", "src-shor", "src-excluded-middle", "src-schoenfeld-1976"]) {
    assert.ok(page.includes(`resources.html#${id}`), `why-it-matters.html doesn't cite ${id}`);
    assert.ok(read("resources.html").includes(`id="${id}"`), `resources.html has no ${id}`);
  }
});
