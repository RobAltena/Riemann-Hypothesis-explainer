// data/verification-history.json, the zero-free overlay constants, and facts quoted on evidence.html
// (the step 11 "Verify" list). Run: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ZERO_FREE, zeroFreeEdge } from "../visualizations/critical-strip.js";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const history = JSON.parse(read("data/verification-history.json"));
const evidence = read("evidence.html");
const AS_OF = "26 November 2026";

test("step 11 verify: every verification-history entry has a source (and the other required fields)", () => {
  assert.ok(history.entries.length >= 15);
  for (const e of history.entries) {
    const label = `${e.year} ${e.who}`;
    assert.equal(typeof e.source, "string", `${label}: missing source`);
    assert.ok(e.source.trim().length > 10, `${label}: empty source`);
    assert.ok(Number.isInteger(e.year) && e.year >= 1850 && e.year <= 2026, `${label}: year`);
    assert.ok(Number.isInteger(e.zeros) && e.zeros > 0, `${label}: zeros`);
    assert.ok(e.kind in history.kinds, `${label}: kind ${e.kind}`);
  }
  assert.ok(history.asOf && history.tableSource);
});

test("verification history is in year order, and the latest record is Platt–Trudgian's 12,363,153,437,138", () => {
  const years = history.entries.map((e) => e.year);
  assert.deepEqual(years, [...years].sort((a, b) => a - b));
  const last = history.entries.at(-1);
  assert.equal(last.zeros, 12363153437138);
  assert.equal(last.kind, "interval");
  assert.equal(Math.max(...history.entries.map((e) => e.zeros)), last.zeros);
  assert.ok(evidence.includes("12,363,153,437,138"));
});

test("step 11 verify: the overlay is drawn from the constant quoted on the page", () => {
  assert.equal(ZERO_FREE.R0, 5.558691);
  assert.equal(ZERO_FREE.tMin, 2);
  assert.ok(evidence.includes("5.558691"), "evidence.html must quote the constant the overlay uses");
  assert.ok(read("resources.html").includes("5.558691"));
  // band widths quoted in the caption
  assert.equal((1 - zeroFreeEdge(100)).toFixed(3), "0.039");
  assert.equal((1 - zeroFreeEdge(10000)).toFixed(3), "0.020");
  // it shrinks forever (no fixed-width band)
  assert.ok(1 - zeroFreeEdge(1e12) < 0.007);
});

test("step 11 verify: the page carries an 'as of' stamp, and the status note elsewhere uses the same date", () => {
  assert.match(evidence, /As of 26 November 2026/);
  assert.ok(evidence.includes('id="a-proof-announced"'));
  const zeros = read("zeros.html");
  assert.ok(zeros.includes(`Status as of ${AS_OF}`) && zeros.includes("evidence.html#a-proof-announced"));
  assert.doesNotMatch(read("resources.html"), /still unproved/);
  assert.doesNotMatch(zeros, /nobody has found that proof/);
});

test("density exponents quoted: Ingham/Huxley 3/5 at σ = 3/4, Guth–Maynard 5/9 there and 30/13 ≈ 2.31 overall, DH 1/2", () => {
  const s = 0.75;
  assert.equal((3 * (1 - s)) / (2 - s), 0.6); // Ingham
  assert.equal((3 * (1 - s)) / (3 * s - 1), 0.6); // Huxley
  assert.equal(((15 * (1 - s)) / (3 + 5 * s)).toFixed(3), (5 / 9).toFixed(3)); // Guth–Maynard Thm 1.2
  assert.equal((5 / 9).toFixed(3), "0.556");
  assert.equal((30 / 13).toFixed(2), "2.31");
  assert.equal(2 * (1 - s), 0.5);
});

test("ln ln T goes from about 1.9 (T = 10^3) to 3.3 (T = 10^12)", () => {
  assert.equal(Math.log(Math.log(1e3)).toFixed(1), "1.9");
  assert.equal(Math.log(Math.log(1e12)).toFixed(1), "3.3");
});

test("every record on the page is cited", () => {
  for (const id of ["src-platt-trudgian-2021", "src-proportion", "src-alpoge-furman-2026", "src-zero-free-mty", "src-guth-maynard",
    "src-lean-rh-2026", "src-alpoge-2026", "src-clay-rules", "src-verification-table"]) {
    assert.ok(evidence.includes(`resources.html#${id}`), `evidence.html doesn't cite ${id}`);
  }
});
