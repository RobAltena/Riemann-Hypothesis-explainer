#!/usr/bin/env node
// Computes the first COUNT non-trivial zeros of ζ on the critical line and writes data/zeros.json.
// Dev-only; the site reads the JSON, not this script.
//
// Usage: node tools/compute-zeros.mjs [count]      (default 10000)
//
// Method (the classical Gram-block approach, in floating point, NOT a rigorous verification):
//   1. Gram points g_n solve θ(g_n) = nπ (n ≥ −1). Gram point g_n is "good" if (−1)^n Z(g_n) > 0.
//   2. Between consecutive good Gram points g_a < g_b, Rosser's rule says there are exactly b − a
//      zeros. (The rule first fails near the 13.9-millionth Gram point, far beyond this range.)
//      We sample Z(t) inside the block, doubling the sampling density until exactly b − a sign
//      changes are found; more than b − a, or still too few at the finest density, is an error.
//   3. Each sign change is refined to a zero with the Illinois (modified regula falsi) method.
// Counting zeros this way confirms the zeros we found are where the theory says they must be;
// it doesn't prove there are no zeros off the line (that needs interval arithmetic plus
// Turing's method, as in published verifications).

import { writeFileSync, mkdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { theta, hardyZ } from "../js/math/zeta.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const COUNT = Number(process.argv[2] ?? 10000);
const MAX_DENSITY = 4096; // max samples per Gram interval before giving up on a block

/** Gram point g_n by Newton's method on θ(t) − nπ, starting from `guess`. */
export function gramPoint(n, guess) {
  let t = guess;
  for (let i = 0; i < 100; i++) {
    const step = (theta(t) - n * Math.PI) / (0.5 * Math.log(t / (2 * Math.PI)));
    t -= step;
    if (Math.abs(step) < 1e-13 * t) return t;
  }
  throw new Error(`Gram point ${n} did not converge`);
}

/** Zero of Z in (a, b), given Z(a)·Z(b) < 0. Illinois method (regula falsi that halves a stale end). */
function refine(a, b, fa, fb) {
  let side = 0;
  let x = a;
  for (let i = 0; i < 100; i++) {
    const prev = x;
    x = (a * fb - b * fa) / (fb - fa);
    const fx = hardyZ(x);
    if (fx === 0 || Math.abs(x - prev) < 1e-13 * x) break;
    if (fx * fb > 0) {
      b = x; fb = fx;
      if (side === -1) fa /= 2;
      side = -1;
    } else {
      a = x; fa = fx;
      if (side === 1) fb /= 2;
      side = 1;
    }
  }
  return x;
}

/** Sign changes of Z on the block [gram[a], gram[b]], sampling `density` points per Gram interval. */
function signChanges(gram, a, b, density) {
  const brackets = [];
  let prevT = gram[a].t;
  let prevZ = gram[a].z;
  for (let k = a; k < b; k++) {
    const g0 = gram[k].t;
    const g1 = gram[k + 1].t;
    for (let j = 1; j <= density; j++) {
      const t = j === density ? g1 : g0 + ((g1 - g0) * j) / density;
      const z = j === density ? gram[k + 1].z : hardyZ(t);
      if (z * prevZ < 0) brackets.push([prevT, t, prevZ, z]);
      prevT = t;
      prevZ = z;
    }
  }
  return brackets;
}

export function computeZeros(count) {
  const zeros = [];
  const gram = []; // index i ↔ n = i − 1
  const stats = { gramPoints: 0, badGramPoints: 0, blocksNeedingRefinement: 0, maxDensity: 1 };
  const addGram = () => {
    const n = gram.length - 1;
    const guess = gram.length ? gram[gram.length - 1].t + Math.PI / (0.5 * Math.log(gram[gram.length - 1].t / (2 * Math.PI))) : 10;
    const t = gramPoint(n, guess);
    const z = hardyZ(t);
    const good = (n % 2 === 0 ? 1 : -1) * z > 0;
    gram.push({ n, t, z, good });
    stats.gramPoints++;
    if (!good) stats.badGramPoints++;
    return gram.length - 1;
  };

  let a = addGram();
  if (!gram[a].good) throw new Error("g_{−1} should be a good Gram point");
  while (zeros.length < count) {
    let b = addGram();
    while (!gram[b].good) b = addGram();
    const expected = b - a;
    let found = null;
    for (let density = 2; density <= MAX_DENSITY; density *= 2) {
      const brackets = signChanges(gram, a, b, density);
      if (brackets.length > expected) {
        throw new Error(`Gram block g_${a - 1}…g_${b - 1}: found ${brackets.length} sign changes, expected ${expected}`);
      }
      if (brackets.length === expected) {
        found = brackets;
        if (density > 2) stats.blocksNeedingRefinement++;
        stats.maxDensity = Math.max(stats.maxDensity, density);
        break;
      }
    }
    if (!found) throw new Error(`Gram block g_${a - 1}…g_${b - 1}: couldn't find all ${expected} zeros`);
    for (const [lo, hi, flo, fhi] of found) zeros.push(refine(lo, hi, flo, fhi));
    a = b;
  }
  return { zeros: zeros.slice(0, count), stats };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const t0 = performance.now();
  const { zeros, stats } = computeZeros(COUNT);
  const seconds = ((performance.now() - t0) / 1000).toFixed(1);
  const out = {
    description: `Imaginary parts γ of the first ${COUNT} non-trivial zeros ρ = 1/2 + iγ of the Riemann zeta function, ascending.`,
    generator: "tools/compute-zeros.mjs",
    generated: new Date().toISOString().slice(0, 10),
    method:
      "Gram points and Rosser's rule: every Gram block was checked to contain exactly the expected number of sign " +
      "changes of Hardy's Z(t), then each zero was refined by the Illinois method. Z(t) from js/math/zeta.js " +
      "(Euler–Maclaurin below t = 2000, Riemann–Siegel above). Double precision, not interval arithmetic: " +
      "this is a computation, not a rigorous verification.",
    accuracy: "About 1e-9 absolute; values are rounded to 10 decimals. Cross-checked against the LMFDB (see OUTLINE.md, step 4).",
    stats,
    count: zeros.length,
    zeros: zeros.map((g) => Number(g.toFixed(10))),
  };
  mkdirSync(join(ROOT, "data"), { recursive: true });
  writeFileSync(join(ROOT, "data", "zeros.json"), JSON.stringify(out, null, 0).replace('"zeros":[', '"zeros":[\n') + "\n");
  console.log(`${zeros.length} zeros up to t = ${zeros.at(-1).toFixed(4)} in ${seconds} s`);
  console.log(stats);
}
