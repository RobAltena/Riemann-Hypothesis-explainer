# Site outline

The plan for the Riemann Hypothesis explainer. Each page below is sized to be built in its own
session. Every HTML page already exists as a skeleton containing a **page brief** (an
`<aside class="page-brief">`) that repeats its entry here, plus `TODO` section stubs, `go-deeper`
stubs and visualization placeholders.

## How to use this in a build session

1. Read `CLAUDE.md` (stack, accuracy bar), then the **Build order** step you are doing, then the
   page's entry under **Pages** below.
2. Only start a step once every step it depends on is marked done in the status table.
3. Build what the step lists. For a page: replace each `<p class="todo">` and each
   `.viz-placeholder`, then delete the `<aside class="page-brief">`.
4. Run the step's **Verify** list *and* the **Definition of done** that applies to it. A step that
   can't pass its checks isn't done. Write down what failed instead of ticking it off.
5. Mark the step done in the status table and tick the page's **Accuracy checks**. If the plan
   changed (a section moved, a visualization reassigned), update this file in the same session.

## Reading order and site map

| # | Page | File | Guiding question |
|---|------|------|------------------|
| 0 | The Riemann Hypothesis | `index.html` | A million-dollar question about where the zeros of one function lie — and why it is really a question about prime numbers. |
| 1 | The Primes | `primes.html` | Is there a pattern to the prime numbers? |
| 2 | Euler and the Zeta Function | `zeta.html` | How can a sum over all whole numbers know anything about primes? |
| 3 | A Detour into Complex Numbers | `complex.html` | Why did Riemann need to feed imaginary numbers into zeta? |
| 4 | Extending Zeta Everywhere | `continuation.html` | If the sum only makes sense for Re(s) > 1, what does ζ(s) even mean elsewhere? |
| 5 | The Zeros and the Critical Line | `zeros.html` | Where are the zeros of zeta, and what exactly does Riemann's hypothesis claim? |
| 6 | How the Zeros Control the Primes | `explicit-formula.html` | Why would the location of some zeros tell us anything about prime numbers? |
| 7 | The Story of the Problem | `history.html` | Who asked this question, and what has happened in the 165+ years since? |
| 8 | What We Know — and What We Don't | `evidence.html` | Isn't it basically true already? What has actually been proved? |
| 9 | Why It Matters | `why-it-matters.html` | What would change if someone proved (or disproved) it? |
| 10 | Wider Connections | `connections.html` | Why do physicists and other mathematicians care about these zeros? |
| 11 | Glossary and Further Reading | `resources.html` | Where can I look up a term, check a claim, or go further? |

The narrative arc: **primes** (the mystery) → **zeta** (the bridge) → **complex numbers** and
**continuation** (the tools) → **the zeros** (the hypothesis) → **zeros → primes** (why it
matters for primes) → history, current knowledge, consequences, connections → resources.

## Build order

Each step is one session. The order follows dependencies: verification tooling first, so every
later step can be checked; then the math and data that the visualizations rely on, each tested on
its own; then pages in reading order. History and the home page come late, and a final review step
closes it out.

### Status

| Step | Deliverable | Depends on | Status |
|------|-------------|------------|--------|
| 0 | Scaffold: page skeletons, `css/style.css`, `js/site.js`, this outline | — | Done |
| 1 | Verification tooling: `tools/serve.mjs`, `tools/check-site.mjs`, `tools/browser-check.mjs`, `visualizations/test.html`, `tests/` | 0 | Done |
| 2 | Math core: `js/math/complex.js`, `js/math/primes.js` + tests | 1 | Done |
| 3 | Zeta: `js/math/zeta.js` + tests | 2 | Done |
| 4 | Zeros data: `tools/compute-zeros.mjs` → `data/zeros.json` + tests | 3 | Done |
| 5 | `primes.html` (+ `sieve`, `prime-staircase`) | 2 | Done |
| 6 | `zeta.html` (+ `partial-sums`, `euler-product`) | 2, 5 | Done |
| 7 | `complex.html` (+ `complex-spiral`, `domain-coloring`) | 3, 6 | Done |
| 8 | `continuation.html` (+ `geometric-continuation`; `domain-coloring` on ζ) | 7 | Done |
| 9 | `zeros.html` (+ `z-function`, `zeta-curve`, `critical-strip`) | 4, 8 | Done |
| 10 | `explicit-formula.html` (+ `explicit-formula`) | 4, 9 | Done |
| 11 | `evidence.html` (+ `verification-history`; zero-free overlay on `critical-strip`) | 9 | Done |
| 12 | `why-it-matters.html` (+ `mertens`, `robin`) | 2, 10 | Done |
| 13 | `connections.html` (+ `zero-spacing`) | 4, 9 | Done |
| 14 | `history.html` (reuses `verification-history`) | 11 | Done |
| 15 | `index.html` (reuses `critical-strip`) | 5–14 | Done |
| 16 | `resources.html` finalised + full-site review | all | Done locally; deploy check open |

`resources.html` is also edited in every content step (5–15): each one adds its sources and
glossary terms there.

### Definition of done (applies to every step from 5 to 15)

Each of these must pass, on top of the step's own **Verify** list:

1. **Automated:** all three commands exit 0:
   ```
   node --test "tests/*.test.mjs"
   node tools/check-site.mjs
   node tools/browser-check.mjs
   ```
   Because the page brief has been removed, check-site now treats the page as finished and fails if
   any `todo`, `viz-placeholder`, broken link or broken anchor is left. browser-check covers the
   mechanical part of items 2 and 3 below: console errors, KaTeX, 375 px overflow, dark mode,
   go-deeper, and mount/destroy/remount for every built visualization.
2. **Each visualization on its own:** opened in `visualizations/test.html?viz=<id>` (via
   `node tools/serve.mjs`), it shows the expected behaviour listed in the step. That part needs a
   human or Claude in Chrome to look at it; the cleanup diagnostics are automatic. Encode the step's
   expected behaviour in `tests/browser-expectations.mjs` so browser-check verifies it from then on.
   Without the extension, use `node tools/screenshot.mjs <page> <out.png> --width 375 [--dark]
   [--selector css]` and look at the image.
3. **In the page:** served with `node tools/serve.mjs` (not opened as `file://`, because ES modules
   need HTTP). Look at it at 375 px and in dark mode: browser-check proves nothing overflows and the
   theme switches, but not that it *reads* well.
4. **Layering:** read the page top to bottom with every `go-deeper` collapsed. It has to make sense
   without them and must not use notation that is only defined inside one.
5. **Accuracy:** every item in the page's **Accuracy checks** is ticked, with a source for each
   (the source goes into `resources.html`, linked from the claim). Anything that couldn't be
   confirmed is reworded or flagged in the text, not left out.
6. **Bookkeeping:** status table updated; new glossary terms added to `resources.html`
   with anchors, and linked from the page.

### Step 1 — Verification tooling

These are dev-only Node scripts with no dependencies and no `package.json`. Nothing in the deployed
site uses them, and the site still deploys as-is; they are not a build step.

- `tools/serve.mjs` — a zero-dependency static server (`node tools/serve.mjs` → http://localhost:8000).
- `tools/check-site.mjs` — a static checker. It exits non-zero on failure and checks:
  - every internal link and `#anchor` resolves;
  - the nav block is identical on every page, and each page marks itself as `aria-current`;
  - every page loads the same KaTeX version and `css/style.css`;
  - external scripts come only from the jsDelivr KaTeX URLs, unless allow-listed here;
  - every `data-viz="id"` is listed in the visualization registry below;
  - **pages without a page brief count as finished**, so they must contain no `class="todo"` or
    `viz-placeholder`, and every `data-viz` on them must have a `visualizations/<id>.js` that
    exports `mount`;
  - it prints a summary: how many pages are pending and how many finished.
- `visualizations/test.html` — a harness. It takes `?viz=<id>&opts=<json>`, mounts the viz into a
  resizable container, and has *Destroy* and *Remount* buttons plus a light/dark toggle.
- `tools/browser-check.mjs` — headless checks in a locally installed Chrome/Edge (DevTools protocol
  over Node's built-in WebSocket; set `CHROME_PATH` if it isn't found). Runs every page at 375 and
  1280 px, then exercises the harness and every built visualization. Added in step 1 so the browser
  checks don't depend on the Claude in Chrome extension being connected.
- `tests/` — tests for the `node:test` runner, run with `node --test "tests/*.test.mjs"` (Node 24
  doesn't accept a bare folder). `tests/fixtures/selftest-viz.js` is a harness self-test fixture,
  not a site visualization.

**Done 2026-11-26.** 22/22 Node tests and 130/130 browser checks pass; check-site reports 12 pending,
0 finished. Breakages (broken link and anchor, case mismatch, nav drift, stray external script,
mixed KaTeX versions, unregistered viz, leftover placeholders, missing or mount-less viz file) are
each covered by a test that edits a temp copy of the site. That replaces the manual
"break a link and revert" check.

**Verify:**
- `node tools/check-site.mjs` exits 0 and reports **12 pending, 0 finished**.
- Break a link in one page and confirm check-site fails and names the file; then revert. Do the
  same with a leftover `todo` on a page whose brief you've temporarily removed.
- Every page served by `serve.mjs` loads with no console errors, and a test `\(\zeta(s)\)` renders
  through KaTeX.
- The harness shows a clear message for an unknown `?viz=` instead of crashing.

### Step 2 — Math core (`complex.js`, `primes.js`)

- `js/math/complex.js`: add, sub, mul, div, abs, arg, exp, log, pow (complex base and exponent),
  conj.
- `js/math/primes.js`: sieve, π(x), Li(x) (offset or logarithmic integral; document which),
  Möbius μ(n), Mertens M(x), σ(n), ψ(x).

**Verify** (`tests/complex.test.mjs`, `tests/primes.test.mjs`):
- Identities: e^{iπ} = −1; |zw| = |z||w|; exp(log z) = z for random z; (z^a)^b behaviour documented
  for branch cuts.
- π(10) = 4, π(100) = 25, π(1000) = 168, π(10⁴) = 1229, π(10⁵) = 9592, π(10⁶) = 78498.
- li(10⁶) ≈ 78627.55 (tolerance 0.01); Li(x) > π(x) for 2 < x ≤ 10⁶ in steps of 1000.
- μ(1..10) = 1, −1, −1, 0, −1, 1, −1, 0, 0, 1; M(10) = −1; M(100) and M(1000) checked against
  OEIS A002321.
- σ(12) = 28; σ(p) = p + 1 for primes p.
- ψ(x) checked against a brute-force sum of ln p over prime powers, for x ≤ 1000.

**Done 2026-11-26.** 50/50 Node tests pass (28 of them new in this step). Decisions that later steps
rely on:
- **Two logarithmic integrals are exported:** `li(x)` = ∫₀ˣ dt/ln t (for the explicit formula and
  R(x)), and `Li(x)` = li(x) − li(2) (Gauss's guess). Every page and readout must say which one it
  uses.
- **Branch cuts:** arg ∈ (−π, π], with −0 on the negative axis treated as +0. sqrt and pow follow
  the same convention.
- **Reference values were fetched from OEIS on 2026-11-26:** M(10ⁿ) = 1, −1, 1, 2, −23 for
  n = 0…4 (A002321), and π(10ⁿ) up to 10⁷ (A006880).
- li(10⁶) is checked two ways: against the literature value 78627.549159, and against an
  independent Simpson integration.
- The tests prove li(x) > π(x) for **every** integer 2 ≤ x ≤ 10⁶, not just in steps of 1000.
- **Sieve limit:** `MAX_SIEVE` = 10⁸. The single-value functions `primePi` and `mertens` cache and
  grow their tables. Pages should prefer the table functions (`primePiTable`, `mertensTable`,
  `sigmaTable`) when plotting.

### Step 3 — Zeta (`zeta.js`)

ζ(s) for any complex s ≠ 1, plus Hardy's Z(t) and θ(t). The method is the session's choice, e.g. an
accelerated alternating series (Borwein) for moderate |t|, the functional equation for Re(s) < 0,
and Riemann–Siegel for large t. Document the accuracy and the valid range in the file header.

**Verify** (`tests/zeta.test.mjs`):
- Known values: ζ(2) = π²/6, ζ(3) = 1.2020569031595942, ζ(0) = −1/2, ζ(−1) = −1/12,
  ζ(−2) = ζ(−4) = 0, ζ(1/2) = −1.4603545088095868 (tolerance 1e−10, or as documented).
- Pole: (s − 1)·ζ(s) → 1 as s → 1.
- Symmetries: ζ(s̄) equals the conjugate of ζ(s), and the functional equation holds at about 50
  random points in |t| < 100.
- The methods agree with each other where their ranges overlap.
- Z(t) is real and changes sign between brackets around the first five zeros: 14.134725141734693,
  21.022039638771555, 25.010857580145688, 30.424876125859513, 32.935061587739189.
- Performance: one ζ evaluation at |t| ≤ 100 takes under ~1 ms in Node, so a domain-colouring
  frame stays interactive. Record the measured time in the file header.

**Done 2026-11-26.** 66/66 Node tests pass (16 new in this step). What later steps should know:
- **API:**
  - `zeta(s)` for any s.
  - `zetaCritical(t)` = ζ(1/2 + it).
  - `hardyZ(t)`, `theta(t)`, `gamma`, `loggamma`.
  - Two methods exported only for cross-checks: `zetaEM` (Euler–Maclaurin) and `zetaBorwein`.
- **Methods:**
  - Re(s) ≥ 0 uses Euler–Maclaurin.
  - Re(s) < 0 uses the functional equation, computed in log space, so ζ(−1 + 5000i) doesn't
    overflow.
  - Trivial zeros return exactly 0.
  - Z(t) uses Euler–Maclaurin below `RS_MIN_T` = 2000 and Riemann–Siegel (C0–C3) above it.
- **Accuracy:**
  - ζ: about 1e−13 relative.
  - Z(t): at most about 1e−9 absolute. At very large t, double precision sets a floor of roughly
    1e−10·(t/10⁴).
- **Cross-checks:**
  - Euler–Maclaurin and Borwein agree to better than 1e−11.
  - The functional-equation path and direct Euler–Maclaurin agree to about 2e−10.
- **Riemann–Siegel coefficients:** these come from the textbook formulas (derivatives of Ψ computed
  by Cauchy integrals), not a copied table. A test proves they are right: the error falls like
  t^(−9/4). A deliberately corrupted C3 term makes three tests fail.
- **Speed** (Node 24): zeta() takes about 0.004 ms per call at |t| ≤ 100; hardyZ(10⁴) about
  0.02 ms. Fine for live domain colouring and for step 4's zero search.

### Step 4 — Zeros data

`tools/compute-zeros.mjs` uses `zeta.js` to find zeros on the critical line (Z sign changes, then
refinement) and writes `data/zeros.json` with the first ~10 000 imaginary parts, the method and
the date. Computing the zeros ourselves avoids licensing questions. Published tables are only used
as a cross-check.

**Verify** (`tests/zeros.test.mjs`):
- The first five values match the published values above to 1e−9.
- 29 zeros have imaginary part in (0, 100], and 649 in (0, 1000].
- The list is strictly increasing, and each entry has a Z sign change within ±1e−6.
- The count up to T stays within a few zeros of the smooth Riemann–von Mangoldt term
  (T/2π)·ln(T/2πe) + 7/8 across the whole range, so no zeros were skipped. Consider Turing's
  method if this proves fragile.
- Spot-check about 10 entries at random against the LMFDB.

**Done 2026-11-26.** 74/74 Node tests pass (8 new in this step).
- **What was computed:** `node tools/compute-zeros.mjs` takes 1.7 s and writes the first 10 000
  zeros (up to t ≈ 9877.78) to `data/zeros.json` (159 KB, 10 decimals). The file records the
  method, the date and run statistics.
- **Method:** Gram points plus Rosser's rule. Every Gram block contained exactly the expected
  number of sign changes. The file states that this is a computation, not a rigorous
  verification.
- **Cross-check against LMFDB:** all 10 000 zeros were compared with
  `lmfdb.org/zeros/zeta/list?N=1&limit=10000` (streamed, not stored). The worst difference was
  6.2e−10, at zero #1923, and no zero differed by more than 1e−6. The tests embed 12 LMFDB values
  as spot checks.
- **Nothing skipped:** a stronger check replaces the planned "within a few of the smooth formula".
  At every good Gram point g_n (more than 9000 of them), exactly n + 1 zeros lie below it, with
  Gram points recomputed independently by bisection. The smooth-formula check also passes: the
  measured max |S(T)| is about 1.44, and the test tolerance is 2.
- **Facts for page content:** these are our own computations, so cite them as such or confirm them
  against literature before stating them.
  - Gram's law failed at 824 of 10 001 Gram points (about 8%). 213 blocks needed denser sampling.
  - The closest pair of zeros is #6709/#6710, 0.0377 apart near t ≈ 7005. This is the well-known
    "Lehmer pair"; check the attribution and details before using it on `zeros.html`.

### Step 5 — `primes.html`

**Verify** (plus the Definition of done):
- `sieve`: running it to 100 leaves exactly 25 unmarked numbers.
- `prime-staircase`: the readout at x = 1000 shows π(x) = 168. The Li(x) curve stays above π(x)
  over the whole range shown and fits more closely than x/ln x.
  *(Corrected during the build: Li(x) > π(x) holds for every x ≥ 8, not right down to x = 2, since
  Li(2) = 0 < π(2) = 1. Li(x) is strictly closer than x/ln x for every x ≥ 227; below that the two
  trade places. Both claims are proved for every real x up to 10⁷ in `tests/primes.test.mjs`.)*

**Done 2026-11-26.** 77 Node tests, 139 browser checks and check-site all pass; the page counts
as finished.
- **Site-wide pieces added in this step:**
  - `js/site.js` mounts every built `figure.viz[data-viz]`, using its `.viz-mount` child and
    optional `data-options` JSON.
  - `visualizations/lib/chart.js` holds shared canvas-chart helpers: responsive HiDPI canvas,
    ticks, label spreading and theme tokens.
  - `css/style.css` gained `--series-1…3` (dataviz reference slots 1–3, validated all-pairs
    against the site's light and dark backgrounds; light slots 2–3 need direct labels or a
    table view), plus styles for viz controls, legends, readouts, tables, `.cite`, the glossary
    and source lists.
  - `tests/browser-expectations.mjs` holds per-visualization behaviour checks. `browser-check`
    runs them and flags any built visualization that has none.
  - `tools/screenshot.mjs`, with the headless code shared via `tools/lib/headless.mjs`, lets a
    session look at the layout without the Chrome extension.
- **Page-fact tests:** every number the page quotes (the 25/16/6 counts, the table, the Li and
  x/ln x errors at 10⁷, the Legendre comparison, Chebyshev's failure at 100, 30031 = 59·509) has
  a test in `tests/primes.test.mjs`. If the text changes, the test must change with it.
- **Sources:** all accuracy checks were confirmed and are listed in `resources.html#sources`.
  - Gauss's "1792 or 1793" was read in Tschinkel's translation of the 1849 letter.
  - Legendre: 1797/98 for the general form, 1808 for 1.08366.
  - Littlewood 1914 (unconditional).
  - Bays–Hudson 2000 for the region near 1.4·10³¹⁶; whether an earlier crossing exists is
    unknown.
  - Chebyshev's 0.92129/1.10555 hold only for sufficiently large x; the page says so and shows
    the bound failing at x = 100.
  - The Hadamard and von Koch page numbers are from memory and unverified; recheck them when
    `resources.html` is finalised in step 16.
- **Glossary terms added:** prime number, composite number, fundamental theorem of arithmetic,
  twin primes, prime-counting function, natural logarithm, logarithmic integral (Li vs li),
  Prime Number Theorem.

### Step 6 — `zeta.html`

**Verify:**
- `partial-sums`: at s = 2 the sum settles to 1.6449… At s = 1 it keeps growing, roughly like
  ln N, with no apparent limit.
- `euler-product`: at s = 2 the partial sum (N = 1000) and the partial product (primes ≤ 1000)
  agree with π²/6 to 3 decimal places.
  *(Corrected during the build: the sum of 1000 terms is 1.643935, within 0.001 of π²/6 but
  differing in the 3rd decimal. The product over the 168 primes is 1.644725, within 0.0003, and
  the closer of the two. The product always sits above the sum. All of this is tested in
  `tests/zeta-page.test.mjs`.)*

**Done 2026-11-26.** 90 Node tests, 196 browser checks and check-site all pass; `zeta.html`
counts as finished.
- **Visualizations:**
  - `partial-sums` has an s slider (0.5–4), presets s = 1, 1.1, 2, 3, and a hover readout.
  - `euler-product` has an s slider (1.05–4), an exact readout for any N, and labelled lines.
  - Both use the new `visualizations/lib/logx-chart.js`, a log-N convergence chart reusable for
    later convergence plots.
  - Their y axes start at 1, where every partial sum and product starts, and the captions say so.
- **Page-fact tests:** every number quoted on the page has a test in `tests/zeta-page.test.mjs`.
  This covers the harmonic totals, the ζ table, ζ(1.001), the Bernoulli formula, Σ1/p ≈ 2.89,
  and the 8.07-vs-10.58 slow convergence at s = 1.1.
- **Sources** are listed under "Euler and the Zeta Function" in `resources.html#sources`:
  - Oresme (around 1350).
  - E41: read 5 Dec 1735, published 1740.
  - The Basel problem (Mengoli is dated "mid-1600s" because sources say 1644 or 1650; the
    accepted proof is from 1741).
  - Apéry 1978/79.
  - Riemann 1859 (Wilkins translation).
  - E72: written 1737, published 1744; the Euler product, and Σ1/p ~ log log x.
  - Mertens 1874.

  The "Euler used real s; complex s is Riemann's" point is made explicitly on the page. The page
  says the Bernoulli family (not "brothers") attempted the Basel problem; that's what the sources
  support.
- **Glossary terms added:** convergent/divergent series, harmonic series, Euler's constant γ,
  Euler product, zeta function.
- **Repairs found in this step:**
  - **Step 5's glossary and sources had lost every backslash** to heredoc escaping (math showed
    as "(operatorname{Li}(x))"). They were rewritten, and check-site now flags LaTeX command words
    without their backslash and tab characters, with tests.
  - **`tools/screenshot.mjs` was clipping element shots by ~8 px.** The scrollbar vanished
    mid-capture and the layout shifted. It now makes the viewport page-height before measuring.
    Earlier screenshots that looked clipped were this artifact, not page overflow.
- **Write files containing backslashes with the Write/Edit tools, never Bash heredocs:** in this
  environment heredocs halve backslashes.

### Step 7 — `complex.html`

**Verify:**
- `complex-spiral`: the tip of the chain at s = 2 lands on 1.645 + 0i, and at s = 2 + 3i it
  matches `zeta.js` to 3 decimal places.
- `domain-coloring` on test functions: z² − 1 shows zeros at ±1, each a single colour cycle; 1/z
  shows a pole with the cycle reversed; the colour legend matches the convention under Shared
  conventions.

**Done 2026-11-26.** 100 Node tests (10 new in `tests/complex-page.test.mjs`), 208 browser checks
and check-site all pass; `complex.html` counts as finished.
- **Visualizations:**
  - `complex-spiral`: σ, t and N (1–100,000, log slider) controls; presets s = 2, 2 + 3i, 1.2 + 8i,
    0.7 + 5i (presets jump to N = 100,000); "Zoom in on the spiral" frames the chain without the long
    first arrow. For σ ≤ 1 no ζ(s) marker is drawn and the readout says the sum has no value.
  - `domain-coloring`: functions z, z², z² − 1, 1/z, (z − 1)/(z + 1); options `fn` and `functions`.
    The image and overlay (axes, hover ring) are separate canvases, so the image pixels are exactly
    the convention. **Step 8:** add ζ to `FUNCTIONS` (with its own window; the current one is fixed
    at −2.5 ≤ Re ≤ 2.5) and pass `{"fn": "zeta", "functions": [...]}` from `continuation.html`.
  - The colouring rule lives in `visualizations/lib/domain-color.js` (`colorFor`, plus
    `rgbHue`/`hueWinding` for tests); the legend is drawn with the same function.
- **Browser checks read the drawn pixels:** the image canvas carries `data-window`, and the checks
  measure the hue winding on a circle round each point (+1 at ±1 for z² − 1, −1 for 1/z, +2 for z²),
  plus black at zeros / white at the pole, and compare the legend ring with `colorFor`.
- **Page-fact tests:** |3 + 2i|, 33.7°, i(3 + 2i), (1 + i)², 2^−(2+3i), ζ(2 + 3i) and the 100/1,000-term
  gaps, the s = 2 chain tip 1.645, and the 1/|t| tail size on σ = 1.
- **Sources** under "A Detour into Complex Numbers" in `resources.html#sources`: Riemann's 1851
  thesis (Wilkins archive), 16th-century origins (Cardano 1545, Bombelli 1572; Wikipedia), Wessel
  (presented 1797, published 1799) and Argand 1806, Euler's formula (Introductio 1748, E101; Cotes
  1714), Wegert's *Visual Complex Functions* (2012).
- **Glossary terms added:** complex number, complex plane, imaginary unit, modulus and argument,
  Euler's formula, domain colouring, zero (of a function), pole, holomorphic function.
- **CSS:** new `.diagram` style for static inline-SVG figures. Scope SVG rules with `> svg`: a plain
  `.diagram svg` also hits KaTeX's internal SVG (it broke the √ in a caption). The older
  `.viz svg` rule has the same latent problem for captions containing \sqrt.

### Step 8 — `continuation.html`

**Verify:**
- `geometric-continuation`: at x = 0.5 the partial sums approach 2; at x = 2 they diverge while
  1/(1 − x) = −1 is shown.
- `domain-coloring` on ζ: pole at s = 1; trivial zeros visible at −2, −4, −6; the first
  non-trivial zeros sit at 1/2 ± 14.13i; the image is mirror-symmetric across the real axis.
- The page never states 1 + 2 + 3 + … = −1/12 as a literal equality. Grep for "−1/12" and "-1/12"
  and read each hit.

**Done 2026-11-26.** 109 Node tests (9 new in `tests/continuation-page.test.mjs`), 214 browser checks
and check-site all pass; `continuation.html` counts as finished. The −1/12 grep has two hits: the
section heading, and the sentence that quotes the popular claim and calls it false. A unit test now
guards this too.
- **Visualizations:**
  - `geometric-continuation`: x slider (−2.5…3), N slider (1–40), presets x = 0.5, −1, 2; the
    convergence band is shaded and the pole is dashed. `partialSum` is exported for the tests.
  - `domain-coloring` now has a per-function window (`view`: centre, minimum spans, max height; equal
    scales on both axes), optional dashed `guides`, a variable name (s for ζ), and no buttons when
    only one function is listed.
  - ζ is rendered progressively: an 8 px pass, then a 2 px pass, ~12 ms per animation frame.
    `data-rendered="true"` marks the end, for tests.
  - **Colour-only mode** ("Show size as brightness" checkbox; option `brightness: false`). It was
    added because |ζ| is tiny along the whole negative axis out to about −13, so with brightness on
    the trivial zeros hide in one black band. With the angle alone they show as colour pinwheels.
    `colorFor(re, im, phaseOnly)` in `lib/domain-color.js`.
- **Browser checks read ζ's pixels**, in a separate mount with the page's options: winding −1 and
  white at the pole s = 1; winding +1 and dark at −2, −4, −6 and at ½ ± 14.1347i; mirror symmetry
  across the real axis (equal brightness, reflected hue h ↔ −h, for at least 95 % of the sampled
  pairs); and in colour-only mode the trivial zeros still wind once and are surrounded by full
  colour.
- **Page-fact tests:** the geometric partial sums, η(½) ≈ 0.6049 and ζ(½) ≈ −1.4604 via η, the η
  formula in the strip, η(1) = ln 2 and the residue, η = 0 at 1 + 2πik/ln 2, the functional
  equation and ξ(s) = ξ(1 − s), ζ(0), ζ(−1), ζ(−3) and η(−1) = ¼, the trivial zeros and the
  conjugate symmetry.
- **Sources** under "Extending Zeta Everywhere" in `resources.html#sources`: Edwards (Riemann's paper,
  both proofs, ξ), the Dirichlet eta function (Widder; Sondow 2003 for η = 0 on Re = 1), Euler E352
  (written 1749, published 1768), Ayoub 1974 (with Hardy's *Divergent Series*), and the
  Wikipedia "1 + 2 + 3 + 4 + ⋯" article (Ramanujan's 1913 letter; no linear, stable method sums it).
  - The account of what Euler did comes from secondary sources and was not checked against E352
    itself. The page says Euler conjectured the relation and that accounts differ on how explicitly he
    stated it.
  - Ayoub's page range (Monthly 81, 1067–1086) is from memory. Recheck it in step 16.
- **Glossary terms added:** analytic continuation, Dirichlet eta function, functional equation,
  Gamma function, Riemann xi function, trivial zeros.
- **Precision notes in the text:** the functional equation is stated as an identity between functions
  (at s = 0, 1, 2, … it holds as a limit). s ↦ 1 − s is a point reflection; it is the combination with
  conjugation that mirrors the strip's zeros across Re(s) = ½. The page says outright that the
  picture is *not* left–right symmetric.

### Step 9 — `zeros.html`

**Verify:**
- `z-function`: the sign changes in the plot line up with `data/zeros.json`, and the hover readout
  at the first zero is within 0.01 of 14.1347.
- `zeta-curve`: at σ = 0.5 the curve passes through the origin near t ≈ 14.13; at σ = 0.6 it
  visibly misses.
- `critical-strip`: the zeros plotted come from `data/zeros.json` at the correct heights; the
  trivial zeros, the pole and the critical line are labelled.

**Done 2026-11-26.** 119 Node tests (10 new in `tests/zeros-page.test.mjs`), 227 browser checks and
check-site all pass; `zeros.html` counts as finished.
- **Visualizations:**
  - `visualizations/lib/zeros-data.js` loads `data/zeros.json` once per page (`loadZeros`) and has
    `countUpTo` and `nearestIndex`. Every visualization that needs the zeros should use it.
  - `critical-strip`: σ from −7 to 3, with t symmetric about 0 (the vertical scale is squeezed).
    Height buttons: 30, 100, 1,000, all 10,000. Hovering a zero shows its value. Options `tMax` and
    `height` are for reuse on index.html. **Step 11:** add the zero-free overlay as an option here.
    The canvas has a `data-map` attribute (plot area and plane window) for tests.
  - `z-function`: 2,000 samples per window. Presets: first zeros (0–50), near 1,000, and Lehmer's
    pair (7004.95, width 0.25). Pan buttons and a start-t box. The readout compares the number of
    sign changes in the window with the number of table zeros there.
  - `zeta-curve`: σ slider (0–1) and trace-up-to-t slider (to 50). The view is fitted to the whole
    0–50 curve so it doesn't jump. Local minima of |ζ| are refined by golden-section search; a
    minimum below 10⁻⁶ counts as passing through 0.
- **Browser checks:**
  - **critical-strip:** the zero counts match the JSON (29 up to t = 100; all 10,000), and pointing
    at the first zero's pixel reads ½ + 14.134725i. The aria-label must name the labelled features.
  - **z-function:** sign changes equal the table count in all three presets, including Lehmer's
    pair, and the hover readout at 14.1347 is within 0.01.
  - **zeta-curve:** σ = 0.5 passes through 0 at 14.134…, and σ = 0.6 misses by 0.07x.
- **Correction made while building:** between Lehmer's two zeros, Z is a tiny *positive* bump (a
  peak of about 0.0040). It does not dip below the axis, as the first draft of the text said. A test
  now checks that Z > 0 throughout the gap.
- **Page-fact tests:**
  - The first five zeros, and N(T) at 100 and 1,000 (29.0 vs 29; 648.6 vs 649).
  - θ(T)/π + 1 against the smooth formula, Z real and |Z| = |ζ|.
  - The Lehmer pair: #6709/#6710, gap 0.038, the closest pair in the table.
  - The zeta-curve misses of 0.08, the 40 Riemann–Siegel terms at t = 10⁴.
  - Gram's law first failing at g₁₂₆ and the 824/10,001 count.
  - Platt–Trudgian's zero count against N(T).
- **Sources** under "The Zeros and the Critical Line" in `resources.html#sources`:
  - Hardy 1914, Siegel 1932, von Mangoldt 1905, Gram 1903, Turing 1953 and Lehmer 1956 (Acta 95,
    291–298).
  - Gram point (first failure at 126; the name "Gram's law" is Hutchinson's, 1925).
  - Platt–Trudgian 2021 (Bull. LMS 53, 792–797; 12,363,153,437,138 zeros, rigorous).
  - LMFDB.
  - Riemann's "very probable" sentence is quoted verbatim from the Wilkins translation (checked in
    the PDF text).
  - **Recheck in step 16:** these page ranges are from memory: von Mangoldt (Math. Ann. 60, 1–19),
    Gram (Acta 27, 289–304), Siegel (45–80), Turing (99–117), Hutchinson (49–60) and Hardy
    (1012–1014).
- **Glossary terms added:** critical line, critical strip, non-trivial zero, Riemann Hypothesis,
  Hardy's Z-function, Gram point.
- **Our own numbers are labelled as ours:** the page calls `data/zeros.json` a double-precision
  computation checked against LMFDB, "not a rigorous verification", and sets it against Platt–Trudgian's
  rigorous interval-arithmetic result.

### Step 10 — `explicit-formula.html`

**Verify:**
- Unit test: the reconstruction of ψ(x) from the first N zeros approaches the exact ψ(x) (from
  `primes.js`) as N grows. Mean absolute error over 2 ≤ x ≤ 100 decreases from N = 10 to 100 to
  1000.
- `explicit-formula`: with N = 0 only the smooth term shows; as N grows, the steps appear at prime
  powers.
- The page states which of π, Π or ψ each formula is about.

**Done 2026-11-26.** 128 Node tests (9 new in `tests/explicit-formula.test.mjs`), 232 browser checks
and check-site all pass; `explicit-formula.html` counts as finished.
- **Math module:** `js/math/explicit.js` exports `psiSmooth`, `pairCoefficients`, `zeroTerms` and
  `psiFromZeros`. Each conjugate pair on the line is computed in closed form,
  2√x(½cos(γ ln x) + γ sin(γ ln x))/(¼ + γ²), and tested against plain complex arithmetic.
- **Verify, as measured:**
  - The mean |error| over 2 ≤ x ≤ 100 (grid offset from the integers) is 1.20, 0.75, 0.29 and 0.07
    for N = 0, 10, 100 and 1000.
  - At N = 1000 the jump is 1.94 at x = 7 and 0.68 at x = 8; at non-prime-powers it is below 0.15.
  - At a jump the formula gives the midpoint.
- **Visualization:**
  - `explicit-formula`: N ladder 0, 1, 2, 3, 5, 10, 20, 50, 100, 200, 500, 1000 (pairs of zeros);
    x ranges 20, 50, 100; a look-at-x box; a true-ψ toggle.
  - Samples are spaced evenly in ln x, at about 0.8·γ_N·ln(x_max) points (capped at 8,000), so the
    fastest wave is resolved.
  - The readout lists the prime powers counted.
  - The page also reuses `prime-staircase` in its "differences" view up to 10⁷, against
    Schoenfeld's RH bound.
- **Which function each formula is about:** ψ throughout the main text, with Π and R(x) in the
  go-deeper box. The page also notes that Li and li differ by 1.045.
- **Attribution:** Riemann sketched the formula for Π(x) in 1859; von Mangoldt proved it in 1895,
  together with the ψ version. "Music of the primes" is explicitly labelled a metaphor, citing
  du Sautoy.
- **Sources** under "How the Zeros Control the Primes": von Mangoldt 1895 (J. reine angew. Math. 114,
  255–305; page range from memory, recheck in step 16), Schoenfeld 1976 (Math. Comp. 30, 337–360,
  Cor. 1, confirmed; plus Johnston's unconditional range up to 1.1·10²⁶), du Sautoy 2003, and
  Wikipedia for R(x) and Gram's series.
- **Correction made while building:** R(10⁷) = 664,667.447, which rounds to 664,667.4; the first
  draft said .5. Fixed on the page and in the glossary, and tested.
- **Glossary terms added:** Chebyshev's function ψ(x), explicit formula, Riemann's R(x).

### Step 11 — `evidence.html`

**Verify:**
- `verification-history`: its data lives in a JSON or JS file in which every entry has a `source`
  field. A unit test fails if any entry is missing one.
- `critical-strip` with the zero-free overlay: the region is drawn from the formula cited on the
  page (with constants), not by eye.
- The page carries an "as of <date>" stamp, and every record (verification height, proportion on
  the line, density exponent) cites a paper.

**Done 2026-11-26.** 135 Node tests (7 new in `tests/evidence-page.test.mjs`), 237 browser checks and
check-site all pass; `evidence.html` counts as finished.
- **The November 2026 proof announcement** came up in this step's research and changed the plan;
  see "Status of RH" under Shared conventions. The page has a new first section,
  `#a-proof-announced`, and every other page links to it from its status note.
- **Visualizations:**
  - `verification-history` reads `data/verification-history.json`. That file has 20 "first N zeros"
    records, each with `year`, `zeros`, `who`, `kind` (published, unpublished or interval) and a
    `source`; the unit test fails on any entry without a source.
  - Counts follow Wikipedia's table (read 2026-11-26); original papers are named where known.
    Height-only computations (Odlyzko and others) are left out on purpose.
  - Markers: filled for published, hollow for unpublished, a diamond for interval arithmetic. Hovering
    shows the source.
  - The function `loadHistory()` is exported for history.html (step 14).
  - `critical-strip` gained the options `xRange` and `zeroFree`, and exports `ZERO_FREE` and
    `zeroFreeEdge`. The band is drawn row by row from σ ≥ 1 − 1/(5.558691 ln|t|), |t| ≥ 2
    (Mossinghoff–Trudgian–Yang), plus its mirror image near σ = 0.
- **Checks:**
  - A unit test ties the constant to the page text and to resources.
  - A browser check reads pixels on both sides of the computed edge at four heights, and checks the
    mirror band.
- **Corrections made while building:**
  - Guth–Maynard at σ = ¾ is T^{5/9} (from their Theorem 1.2, 15(1−σ)/(3+5σ)), not T^{15/26}
    (the uniform 30/13 exponent). Fixed and tested.
  - The first draft said the first li/π crossing is "believed" to be near 1.4·10³¹⁶; it is only
    known that one occurs there.
- **Sources** under "What We Know — and What We Don't":
  - Alpöge's note (alpo.ge/remark.pdf) and the Lean FRO / Mathlib joint statement (21 Nov 2026).
  - The Clay rules.
  - Wikipedia's verification table.
  - Proportion records (Selberg, Levinson, Conrey, PRZZ; volume details from memory, so recheck in
    step 16).
  - Alpöge–Furman (arXiv:2608.13637).
  - MTY zero-free region.
  - Bohr–Landau and Selberg's S(T), via Wikipedia.
  - Guth–Maynard (Annals 203 (2026) 623–675, confirmed).
  - Odlyzko–te Riele 1985.
- **Glossary terms added:** formal proof, zero-free region, zero-density estimate.
- **Not re-verified:** the exact counts for each entry in the verification table beyond Wikipedia
  (e.g. Lehmer's 15,000 → 25,000, Rosser–Yohe–Schoenfeld 3.5 million). Recheck them against the
  original papers in step 16.

### Step 12 — `why-it-matters.html`

**Verify:**
- `mertens`: the readout at x = 1000 matches `primes.js`, and the ±√x envelope is drawn.
- `robin`: the violation at n = 5040 is visible, and no n in the plotted range above 5040 violates
  the inequality. Add a unit test checking 5041 ≤ n ≤ 10⁵.
- The cryptography paragraph has been checked against a source. The Mertens conjecture
  (disproved) is clearly distinguished from the RH-equivalent bound.
- The page carries the status note (Shared conventions, "Status of RH"); its "what would change if
  someone proved it" framing is consistent with "announced, under assessment".

**Done 2026-11-26.** 145 Node tests (10 new in `tests/why-it-matters.test.mjs`), 246 browser checks and
check-site all pass; `why-it-matters.html` counts as finished.
- **Math module:** `js/math/criteria.js` exports `E_GAMMA`, `ROBIN_LAST`, `robinRatio`, `robinScan`,
  `harmonic` and `lagariasBound`. Möbius, Mertens and σ tables were already in `primes.js`.
- **Verify, as measured:**
  - For 3 ≤ n ≤ 10⁶ exactly 26 numbers break Robin's inequality, the last being 5040 (ratio 1.7910).
    No n from 5041 to 10⁶ does. The closest is n = 10,080, at 1.7558. The smallest margin to e^γ for
    n ≤ 10⁵ is 0.0016, so floating point can't decide any case.
  - Lagarias's inequality holds for n ≤ 10⁵, with equality only at n = 1.
  - M(1000) = 2, M(10⁶) = 212, M(10⁷) = 1037. From x = 1000 to 10⁷, |M(x)| < √x/2.
- **Visualizations:**
  - `mertens`: x ranges 1,000, 100,000 and 10 million. Per pixel column it draws the walk's min–max, so
    no step is lost. There is a look-at-x box and an optional coin-flip comparison walk (seeded, steps only
    at squarefree n). The readout gives the up/down counts and M(x)/√x. Browser checks: the readout
    matches `primes.js` at 1000; pixels in the envelope colour on both ±√x curves at three x; and
    M(10⁷) = 1,037.
  - `robin`: n ranges 10⁴, 10⁵ and 10⁶, on a log axis. Each n is binned into a pixel cell. Violations are
    drawn as orange dots, or as triangles when they are off the scale. The closest approach above 5040 has
    a green ring. Browser checks: for each range the summary matches `robinScan`, with nothing above
    5040; the 5040 dot is the violation colour; and the readouts are right at 5040 and 10,080.
- **Accuracy notes:**
  - The cryptography paragraph is checked against Amit, "The overselling of mathematics" (Parabola 2021),
    plus Shor for the real quantum threat.
  - The Mertens conjecture has its own labelled paragraph: false, with the 1.06 and −1.009 from the
    Odlyzko–te Riele abstract. RH needs only x^{1/2+ε}.
  - γ is explicitly flagged as Euler's constant, not a zero height.
- **Corrections made while building:**
  - The first draft quoted "a few tens of millions" as the RH error at 10¹². With Schoenfeld's constant
    it is about 1.1 million (one part in 30,000).
  - The first draft compared x^0.525 with √x ln x the wrong way round. x^0.525 is actually the
    *smaller* of the two up to about 2·10⁹³, so the page now says RH's gain for short intervals is modest.
    The crossover is tested.
- **Sources** under "Why It Matters":
  - PNT error term (Wikipedia), Cramér 1920 (via Wikipedia's Prime gap), Baker–Harman–Pintz 2001 and
    Legendre's conjecture.
  - Littlewood 1912 (title and pages from memory; recheck in step 16), Mertens 1897 (pages from memory;
    recheck), Gronwall 1913, Robin 1984 and Lagarias 2002.
  - Miller 1976, Rabin 1980, Bach 1990, AKS 2004, Hooley 1967, Deshouillers et al. 1997 and Helfgott 2013.
  - Amit 2021, Shor and Wikipedia's "Excluded middle".
  - The Odlyzko–te Riele entry gained the abstract's bounds and the CWI preprint link.
- **Glossary terms added:** Generalized Riemann Hypothesis, Mertens function, Möbius function,
  Robin's inequality, sum of divisors.
- **Also changed:** evidence.html's "next page has the details" now links to `#the-mertens-function`.

### Step 13 — `connections.html`

**Verify:**
- `zero-spacing`: the normalised spacings have a mean in [0.95, 1.05] (unit test), and the
  prediction curve integrates to 1.
- If the GUE curve uses the Wigner surmise, the caption says it is an approximation.
- Every speculative programme (Hilbert–Pólya, Berry–Keating) is labelled as speculative in the
  text.

**Done 2026-11-26.** 153 Node tests (8 new in `tests/connections.test.mjs`), 250 browser checks and
check-site all pass; `connections.html` counts as finished.
- **Math modules:**
  - `js/math/spacing.js`: `unfold` (θ(γ)/π + 1), `spacings`, `pairDifferences`, `densityHistogram`,
    `wignerGUE`, `poissonSpacing`, `montgomery`, `integrate`.
  - `js/math/curves.js`: `countPoints` for y² = x³ + ax + b mod p.
- **Verify, as measured:**
  - The mean normalized spacing is 1.000 for zeros 1–1,000, 1–10,000 and 5,001–10,000 (the unfolding
    telescopes, so this is close to automatic).
  - The Wigner surmise and Poisson both integrate to 1 (Simpson). The surmise also has mean 1.
  - The caption calls the surmise an approximation (tested).
- **Visualization:**
  - `zero-spacing` has two views. "Gaps to the next zero" is a 30-bin density histogram on [0, 3],
    against the Wigner surmise and e^{−s}. "All pairs" plots pairs per zero per unit distance against
    Montgomery's curve and 1.
  - Ranges: zeros 1–1,000, 1–10,000 and 5,001–10,000.
  - The readout gives the share of gaps below 0.25 against both predictions, and the smallest gap
    (Lehmer's pair). Test hooks: `data-map` and `data-bars`.
  - Browser checks: the spacing readout and bar shape (near-zero bar < 0.05, histogram area ≈ 1); the
    pair view is low near 0 and ≈ 1 far out; the range buttons work.
- **Honest about the fit:** among the first 10,000 zeros, 0.96% of gaps are below 0.25, against 1.6%
  (surmise) and 22.1% (Poisson). So the zeros are a little *more* regular than GUE at these heights.
  The page says so and cites Bogomolny–Bohigas–Leboeuf–Monastra 2006 for finite-height corrections. It
  also says Odlyzko's high-zero data is what makes the match convincing.
- **Accuracy notes:**
  - GUE is distinguished from the orthogonal ensemble that fits heavy nuclei.
  - Montgomery's proved result (restricted Fourier support, assuming RH; at least ⅔ of zeros simple)
    is separated from the conjecture.
  - Finite-field table: y² = x³ + x + 1, computed and tested row by row. Hasse's bound is checked for
    every p < 10⁵ (excluding 2 and 31); its tightest case is p = 14,051 at 99.97%.
  - The status note sits in the finite-field section.
- **Correction made while building:** the first caption said the surmise differs from the exact GUE
  curve "by about 1–2%". I couldn't source that number, so it now says "very close".
- **Sources** under "Wider Connections":
  - Montgomery 1973, IAS Letter 2013, Montgomery's recollection (Watkins), Wigner 1955, Dyson 1962.
  - Odlyzko 1987 (the height 10¹² is from memory; recheck in step 16) and Odlyzko 1989.
  - Bogomolny et al. 2006, the Pólya–Odlyzko correspondence, Wikipedia's Hilbert–Pólya conjecture.
  - Berry–Keating 1999, Connes 1999, Rudnick–Sarnak 1996, Wikipedia's RH generalizations
    (Davenport–Heilbronn).
  - Milne's survey, Deligne 1974, Katz–Sarnak 1999.
- **Glossary terms added:** Dirichlet L-function, finite field, Hilbert–Pólya conjecture, pair
  correlation, random matrix theory / GUE, Weil conjectures.

### Step 14 — `history.html`

**Verify:**
- Every date, name and quotation has a source. Riemann is quoted only from a named translation.
- Cross-check: dates mentioned on other pages (1737, 1859, 1896, 1900, 1914, 2000, …) agree with
  this page. Grep every page for each year.
- The timeline ends with the 2026 events (Alpöge–Furman, August; the Lean proof and its certification,
  20–21 November) stated as on evidence.html, plus the status note. Re-check their status on the day.

**Done 2026-11-26.** 158 Node tests (5 new in `tests/history.test.mjs`), 250 browser checks and check-site
all pass; `history.html` counts as finished (10 finished, 2 pending: index, resources).
- **Structure:**
  - Dated `.timeline` lists for "Before Riemann", "The twentieth century" and the 2026 events.
  - Narrative sections for 1859, 1896 and the Clay prize.
  - `verification-history` reused with its default options.
  - Go-deeper boxes: four translated excerpts, and Riemann's Nachlass (with the Riemann–Siegel formula).
- **New CSS:** `.timeline` (bulletless, left rule) and `blockquote`.
- **Quotations:** all four excerpts and the "very probable" remark are from Wilkins's 1998 preliminary
  translation. They were compared word for word with his LaTeX source `EZeta.tex` (downloaded
  2026-11-26); the only normalization was LaTeX markup. The remark is identical to the one on zeros.html
  (tested).
- **Date cross-check** (`tests/history.test.mjs`): 17 events (Euler 1737, Hadamard 1896, Hardy 1914,
  Siegel 1932, Hilbert 1900, Gram 1903, von Mangoldt 1895/1905, von Koch 1901, Selberg 1942,
  Levinson 1974, Conrey 1989, Montgomery–Dyson 1972, Odlyzko–te Riele 1985, Clay 2000, Turing, Dirichlet,
  Littlewood). For each, every year written next to it on every page must be in the allowed set. No
  real disagreements were found; two false positives led to tighter patterns. A second test requires a
  `.cite` in every timeline entry or paragraph on the page that contains a year.
- **2026 status re-checked on the day** (news 21–26 Nov). Unchanged: the Lean certification stands and
  human review is under way. The timeline states only what evidence.html states.
- **Corrections made while building:**
  - The draft called Dirichlet 1837 the first time analysis settled a question about primes. Wrong:
    Euler 1737 already did. Reworded.
  - The draft said new Academy members were "expected" to report on their research. That isn't sourced,
    so it now says Riemann marked the honour with an account of new research.
  - The draft said RH is "the only" Millennium problem also on Hilbert's list. Not confirmed, so removed.
  - The brief's "eight-page paper" is not stated anywhere I could check, so the page says "short, a
    handful of pages".
- **Sources** under "The Story of the Problem":
  - MacTutor Riemann biography (with Wilkins's life page).
  - Dirichlet 1837 (page range from memory; recheck in step 16).
  - Hilbert 1900 / Newson 1902, Booker 2006 (plus Casselman).
  - The SUB Göttingen Nachlass description plus Dedekind–Weber 1876.
  - Wikipedia for the housekeeper story (flagged).
  - Clay 2000 (claymath.org plus Wikipedia).
- **Glossary terms added:** Millennium Prize Problems, Riemann–Siegel formula.

### Step 15 — `index.html`

**Verify:**
- The roadmap has one card per finished page, in reading order, and each card's guiding question
  matches the page's lede.
- After this step check-site reports **0 pending** apart from `resources.html`.
- The hero and "open since 1859" claims carry the status note; grep every page for "open",
  "unproved", "unsolved" and "nobody" and check each hit against the status convention.

**Done 2026-11-26.** 162 Node tests (4 new in `tests/index.test.mjs`), 250 browser checks and check-site
all pass; 11 finished, 1 pending (resources).
- **Structure:**
  - Hero sentence (`.hero`), then a four-bullet gloss of each part of it. The trivial zeros are named
    and said to be *off* the line; "interesting" = non-trivial.
  - `critical-strip` with `{"tMax": 30}` (default σ range, so the trivial zeros −2, −4, −6 show).
  - Status note right after the "160 years / Clay" paragraph.
  - Go-deeper: the precise statement plus one bullet per ingredient, each linked to its page.
  - `.roadmap` cards for parts 1–11. Resources is included although it is finished only in step 16.
- **Tests:** cards are in nav order, each card's title/question equals the page's h1/lede, and its
  "Part n" matches the page's eyebrow. Also checked: the status note matches zeros.html word for word,
  every `resources.html#…` link resolves, and the accuracy wording below is present.
- **Status grep** ("open", "unproved", "unsolved", "nobody" on every page). Two hits were changed:
  - primes.html (which has no status note) called the size of π(x) − Li(x) "the open question". It
    now says "the real question".
  - The evidence.html zero-free caption now says "by ordinary means, nobody has proved…", matching the
    sentence after it.
  - The other hits are about other problems (twin primes, Artin, Hilbert–Pólya, Connes's route) or
    the word "open" in other senses. They are fine.
- **Corrections made while building:** the draft said s "has to be complex to have any zeros at all".
  That's wrong, because the trivial zeros are real. It now says the sum is never 0, so zeta has to be
  extended and s allowed to be complex.
- **Sources:** none new. The page cites existing entries: Platt–Trudgian 2021, Riemann 1859, Hilbert 1900,
  Clay 2000, Hadamard/de la Vallée Poussin 1896, Littlewood 1914, von Koch 1901. **Glossary terms:**
  none new. It links trivial-zeros, non-trivial-zero, critical-strip, critical-line, pole,
  millennium-prize-problems, prime-number-theorem, riemann-hypothesis, euler-product,
  analytic-continuation and functional-equation.

### Step 16 — `resources.html` and full-site review

**Verify:**
- check-site reports **12 finished, 0 pending**.
- Every glossary anchor is linked from at least one page, and every link into the glossary
  resolves. Add both checks to check-site.
- A full click-through of the site in reading order using only the pager, with no dead ends.
- Repeat the 375 px, dark mode and console checks on every page.
- Deploy to a static host (e.g. GitHub Pages) and repeat the console check there, to catch any
  path or case-sensitivity issues that the local server on Windows hides.

**Done locally 2026-11-26; the deploy check is still open.** Results: 166 Node tests, 274 browser checks and
check-site all pass, with 12 finished and 0 pending.
- **resources.html:**
  - Brief removed and a short intro added.
  - Glossary go-deeper: formal definitions (holomorphic, zero/pole order, continuation, ζ, Euler product,
    Γ, ξ and the functional equation, the zeros, RH, GRH, π/ψ/Π, li/Li, μ/M, N(T)/S(T)/N(σ,T) with
    Riemann–von Mangoldt, θ/Z/Gram points, pair correlation, and RH for curves).
  - Notation table (`.number-table.text-table`, left-aligned). The asymptotic "∼" was left out because
    no page uses it in that sense; evidence.html's \(n \sim N\) means a dyadic range.
  - Reading list at three levels.
  - Primary sources and data: Riemann 1859 (Wilkins), Hilbert, the Clay/Bombieri description and the
    2006 book PDF, LMFDB, Odlyzko's tables, and the site's own data files.
- **Rechecked the citations that steps 13–14 marked "from memory":**
  - Dirichlet 1837: pp. 45–81, confirmed (MathWorld, the Werke contents, arXiv:0808.1408).
    Wikisource says 45–71, which is the odd one out.
  - Littlewood, CR 154 (1912), 263–266: confirmed, note of 29 Jan 1912.
  - Mertens, Sitzungsber. Wien IIa 106 (1897), 761–830: confirmed.
  - Odlyzko 1987: zeros \(10^{12}+1\) to \(10^{12}+10^5\), confirmed from the AMS abstract.
- **Rechecked the citations that steps 5–11 marked "from memory"** (2026-11-26, Crossref metadata,
  with Wikipedia's RH reference list where Crossref has no record):
  - Confirmed as printed: Hadamard 1896, von Koch 1901, Ayoub 1974, Hardy 1914, Siegel 1932,
    von Mangoldt 1895 and 1905, Gram 1903, Hutchinson 1925, Turing 1953, Lehmer 1956 (Acta 95).
  - Filled in: de la Vallée Poussin pp. 183–256, Selberg no. 10 (59 pp.), Levinson 383–436, Conrey 1–26,
    PRZZ article 2, and Lehmer's sequel (Mathematika 3 (1956), 102–108; also in `data/verification-history.json`).
  - **Still not checked against the original papers:** the zero counts in the verification table
    (Lehmer, Meller, Lehman, Rosser–Yohe–Schoenfeld, Brent, van de Lune et al.). The AMS/Wiley/Springer
    abstract pages couldn't be fetched. The page and the data file already credit these counts to
    Wikipedia's table, so nothing claims more than that.
- **Licences:** the site redistributes no outside zero data. `data/zeros.json` is self-computed and only
  compared with LMFDB. LMFDB auxiliary datasets are CC BY-SA; the page says so.
- **check-site, new checks (with tests):**
  - Every glossary term (`<dt id>` in the first `dl.glossary`) is linked from some other page.
  - Every `resources.html#…` link names an existing id.
  - Each pager's prev/next follows the nav order, and the last page's "next" goes back to index.html.
    This is the click-through check, done statically. resources.html got "Back to the start →".
- **browser-check:** the 375 px and 1280 px overflow is now also measured with every go-deeper open.
  Before this, content inside closed `<details>` was never measured. All pages pass.
- **screenshot.mjs:** new `--open` flag.
- **Looked at:** the new resources sections at 375 px, light and dark. Every other page passes the
  automated 375 px, dark-mode and console checks, and each was looked at in its own step.
- **Open: deploy check.** The repo has no remote and no `gh` CLI. To finish, push to a static host,
  then run the console check against the deployed URL.

## Shared conventions

- **Math rendering:** KaTeX 0.16.11 via jsDelivr with auto-render; inline `\( … \)`, display `\[ … \]`.
  Rendered by `js/katex-init.js`, a classic (non-module) script, so math also renders when a page is
  opened straight from disk (`file://`), where browsers block ES modules. `js/site.js` (a module) only
  mounts the visualizations; from `file://` each figure shows a note saying to use `node tools/serve.mjs`.
  browser-check verifies both (no raw `\(`/`\[` left over HTTP or from `file://`).
- **Notation:** s = σ + it; ρ = a non-trivial zero; π(x), ψ(x), Li(x), N(T). Use it identically everywhere.
- **Layering:** main text needs no prior math; rigour goes in `<details class="go-deeper">`.
- **Visualizations:** one file per viz in `visualizations/`, each exporting
  `mount(container, options) → { destroy() }` (see `visualizations/README.md`). Pages mount them
  into `<figure class="viz" data-viz="…">`.
- **Domain colouring:** hue = argument, brightness = modulus; same convention on every page.
  Precisely (`visualizations/lib/domain-color.js`): hue = arg f in degrees, counterclockwise, 0° red
  (positive real), 90° yellow-green, 180° cyan, 270° violet; lightness = (2/π)·arctan|f| (black at 0,
  full colour at |f| = 1, white as |f| → ∞); saturation 100 %. Every picture and legend uses `colorFor`.
  A "colour only" variant (angle alone, lightness fixed at ½) is available as a checkbox wherever the
  explorer appears; the default is always the full convention.
- **Shared chrome:** header nav and footer are duplicated in each HTML file — if you add or rename
  a page, update the nav in all of them.
- **Status of RH (decided by the site owner, 2026-11-26): "announced, under assessment".** On
  20 Nov 2026 Levent Alpöge released a Lean proof of RH; on 21 Nov the Lean FRO and Mathlib Initiative
  certified the statement and proof. There is no human-readable proof or peer review yet, and Clay
  hasn't acted (its rules need publication + 2 years + general acceptance).
  - The site keeps explaining the problem "as it has stood since 1859", but **every page that
    describes RH as open, unproved or unsolved carries the status note** below, word for word,
    linking to `evidence.html#a-proof-announced`.
  - Built so far: zeros.html (in "The hypothesis"), why-it-matters.html (after the intro),
    connections.html (in "A version that's been proved", where the original is contrasted with the proved
    finite-field version), history.html (end of "A million-dollar problem", after the 2026 timeline) and
    index.html (after the "160 years / Clay" paragraph under the hero).
    The glossary entry has a one-line version. Unit tests in `tests/why-it-matters.test.mjs`,
    `tests/connections.test.mjs`, `tests/history.test.mjs` and `tests/index.test.mjs` check that those
    copies match zeros.html word for word.
  - When the date in the note changes, update every copy, the evidence page's "as of" stamp and
    `AS_OF` in `tests/evidence-page.test.mjs`.

  ```html
  <p class="status-note"><strong>Status as of 26 November 2026.</strong> On 20 November 2026 Levent Alpöge
    released a proof of the Riemann Hypothesis in the form of a Lean formalization, and on 21 November the
    Lean FRO and Mathlib Initiative certified the formal statement and proof as correct. There is not yet a
    human-readable account of the proof, and the mathematical community's assessment is still under way. This
    site explains the problem as it has stood since 1859 and will be updated as that assessment develops.
    Details: <a href="evidence.html#a-proof-announced">What We Know — and What We Don't</a>.</p>
  ```

## Visualization registry

| File | Shows | Used on |
|------|-------|---------|
| `visualizations/sieve.js` | **Sieve of Eratosthenes** — Primes as what's left after crossing out multiples; why they are the 'atoms' of multiplication. | primes |
| `visualizations/prime-staircase.js` | **Prime-counting staircase** — π(x) against x/ln x and Li(x), zoomable from x≈100 to x≈10^7: jagged up close, smooth from afar; Li(x) is the better fit. | primes, explicit-formula |
| `visualizations/partial-sums.js` | **Partial sums of Σ 1/n^s** — Slider for real s: the sum diverges at s = 1 and converges for s > 1 (e.g. to π²/6 at s = 2). | zeta |
| `visualizations/euler-product.js` | **Sum vs. Euler product** — Partial sums over integers and partial products over primes converging to the same ζ(s). | zeta |
| `visualizations/complex-spiral.js` | **Arrows in the complex plane** — Each term n^(−s) drawn as a rotated, shrunk arrow; their head-to-tail chain spirals toward ζ(s) when Re(s) > 1. | complex |
| `visualizations/domain-coloring.js` | **Domain-coloring explorer** — Colour = angle, brightness = size. Teaches how to read zeros and poles on simple functions (complex page), then shows ζ itself (continuation page). | complex, continuation |
| `visualizations/grid-warp.js` | **Grid warp** — A grid of lines animated into its image under f (z, z², z² − 1, 1/z, (z − 1)/(z + 1)), then under ζ on part of Re(s) > 1, then under the extended ζ on −5 ≤ Re(s) ≤ 3. Shows lines bending while right angles survive, z² covering the plane twice, ζ crowding towards 1 and never reaching 0 on the half-plane where the sum converges, and the image of the critical line passing through 0 at each zero. | complex, continuation |
| `visualizations/geometric-continuation.js` | **Continuing 1 + x + x² + …** — Partial sums agree with 1/(1−x) inside |x| < 1 and blow up outside, while 1/(1−x) carries on: the model case of analytic continuation. | continuation |
| `visualizations/z-function.js` | **Hardy Z-function** — Real-valued Z(t) along the critical line; every sign change is a zero of ζ on the line. Pan along t, zeros marked. | zeros |
| `visualizations/zeta-curve.js` | **The image of a vertical line** — Trace ζ(σ+it) as t increases, σ on a slider: at σ = 1/2 the curve keeps passing through 0; nearby σ it misses. | zeros |
| `visualizations/critical-strip.js` | **Map of the critical strip** — The s-plane with pole, trivial zeros, critical strip, critical line, and computed non-trivial zeros; optional overlay of the proven zero-free region. | index, zeros, evidence |
| `visualizations/explicit-formula.js` | **Primes rebuilt from zeros** — ψ(x) (or π(x)) reconstructed from the main term plus the first N zero contributions; slider for N sharpens the staircase. | explicit-formula |
| `visualizations/verification-history.js` | **How far we've checked** — Log-scale chart of how many zeros (or what height) were verified on the line, by year, from Riemann's own few to today. | history, evidence |
| `visualizations/mertens.js` | **Mertens function walk** — M(x) = Σ μ(n) behaves like a random walk; RH ⇔ it stays within x^(1/2+ε). Plot against ±√x. | why-it-matters |
| `visualizations/robin.js` | **Robin's inequality** — σ(n)/(n ln ln n) for n up to 10⁶ (log axis) against the line e^γ; RH ⇔ the inequality holds for every n > 5040. | why-it-matters |
| `visualizations/zero-spacing.js` | **Spacing between zeros** — Histogram of normalized gaps between consecutive zeros vs. the GUE random-matrix prediction (Wigner surmise) and vs. purely random (Poisson) gaps; second view: pair correlation vs. Montgomery's 1 − (sin πu/πu)². | connections |

## Pages

### 0. The Riemann Hypothesis — `index.html`

> A million-dollar question about where the zeros of one function lie — and why it is really a question about prime numbers.

**What this page explains.** The destination before the journey: a plain-language statement of the Riemann Hypothesis, a one-paragraph answer to 'why do people care?', and a roadmap of the site with a sentence and link per page.

**Why it's here.** Readers need to know where the path leads before they'll walk it. The home page sets the promise (RH is about primes), sets expectations for the layered format (intuitive first, 'go deeper' on demand), and lets returning readers jump straight to any topic.

**Builds on:** — · **Leads to:** `primes.html`

**Intuitive layer**
- One-sentence statement: 'all the interesting zeros of the zeta function lie on a single straight line'
- Why it matters in one breath: it would pin down how regularly the primes are spread out
- It is one of the Clay Millennium Prize Problems (2000) and has been open since 1859

**Go-deeper layer**
- The precise statement: every non-trivial zero ρ of ζ(s) has Re(ρ) = 1/2
- A pointer explaining which pages build each ingredient of that sentence

**Sections**
- **The question in one sentence** — Hero statement plus the critical-strip picture of zeros sitting on a line. *Viz:* `critical-strip`. *Go deeper:* The precise statement, with each term linked to the page that defines it.
- **Why anyone cares** — Primes look random up close but regular from afar; RH is the claim that they are as regular as they could possibly be.
- **The journey** — Roadmap cards: one per page, in reading order, each with its guiding question.
- **How to read this site** — Explain the layered format: main text needs no prior math; 'go deeper' boxes contain the rigour.

**Accuracy checks**
- [x] 'Interesting zeros' must be clearly glossed as non-trivial zeros; don't imply the trivial zeros are on the line
  (the hero gloss says the trivial zeros are "not on the line"; tested)
- [x] Clay prize: announced 2000, US$1 million; don't overstate what a proof would 'unlock' [Clay 2000]. Consequences
  are only pointed to why-it-matters.html, including what a proof would *not* do.

### 1. The Primes — `primes.html`

> Is there a pattern to the prime numbers?

**What this page explains.** What primes are and why they are the building blocks of all whole numbers; that there are infinitely many; that their gaps are irregular; and that, counted in bulk, they thin out with striking regularity — the prime-counting function π(x), Gauss's and Legendre's guesses, and the Prime Number Theorem.

**Why it's here.** The Riemann Hypothesis is, at bottom, a claim about how closely a smooth curve can track the jagged count of primes. This page creates the tension the whole site resolves: locally random, globally regular. Everything later is a tool for making that 'regular' precise.

**Builds on:** — · **Leads to:** `zeta.html`

**Intuitive layer**
- Primes as atoms: every whole number factors into primes in exactly one way
- Euclid: there is no largest prime
- Gaps look erratic (twin primes, long deserts)
- Zoom out: π(x) looks like a smooth curve; the density near x is about 1/ln x

**Go-deeper layer**
- Euclid's proof
- Statement of the Prime Number Theorem: π(x) ~ x / ln x, and the sharper Li(x)
- Relative vs. absolute error — the PNT controls the first, RH the second
- Chebyshev's bounds (1850s) as the first rigorous progress

**Sections**
- **Atoms of arithmetic** — Definition, unique factorisation, the sieve. *Viz:* `sieve`. *Go deeper:* Euclid's proof of infinitely many primes.
- **No obvious pattern** — Gaps, twin primes, the feeling of randomness.
- **Counting primes: π(x)** — Introduce π(x) and the staircase picture. *Viz:* `prime-staircase`.
- **Gauss's guess** — Density ~ 1/ln x, x/ln x, and the logarithmic integral Li(x). *Go deeper:* Definition of Li(x); why it beats x/ln x.
- **The Prime Number Theorem** — Stated here, proved 1896 (story on the History page). The open question: how big is the error π(x) − Li(x)? *Go deeper:* Relative vs. absolute error; Chebyshev's bounds.

**Accuracy checks**
- [ ] Gauss's conjecture date (~1792–93, aged ~15) comes from his own 1849 letter to Encke — attribute it that way
- [ ] Legendre's formula x/(ln x − 1.08366) — check publication year (1798 vs 1808 edition)
- [ ] Don't say Li(x) > π(x) always: Littlewood (1914) proved the sign changes infinitely often

### 2. Euler and the Zeta Function — `zeta.html`

> How can a sum over all whole numbers know anything about primes?

**What this page explains.** Infinite sums that converge or diverge (harmonic series vs. Σ 1/n²); Euler's solution of the Basel problem (π²/6); the zeta function ζ(s) = Σ 1/n^s for real s > 1; and Euler's product formula, which rewrites that sum as a product over primes.

**Why it's here.** The Euler product is the bridge of the whole subject: it is the reason a function defined by a sum over all integers encodes the primes. Without this page, 'zeros of zeta' and 'distribution of primes' look unrelated.

**Builds on:** `primes.html` · **Leads to:** `complex.html`

**Intuitive layer**
- Adding ever-smaller pieces can stay finite or not
- 1 + 1/4 + 1/9 + … = π²/6 — a surprise link between primes-free arithmetic and circles
- The product over primes 'unpacks' into the sum because of unique factorisation

**Go-deeper layer**
- Proof that the harmonic series diverges
- Derivation of the Euler product from unique factorisation
- Euler's proof that Σ 1/p diverges (a stronger 'infinitely many primes')
- ζ(2k) via Bernoulli numbers

**Sections**
- **Sums that settle, sums that don't** — Harmonic series vs. squares. *Viz:* `partial-sums`. *Go deeper:* Harmonic series divergence proof.
- **The Basel problem** — Euler's 1734/35 result π²/6. *Go deeper:* ζ(2k) and Bernoulli numbers.
- **Meet ζ(s)** — Definition for real s > 1; behaviour as s → 1.
- **The Euler product** — Sum over integers = product over primes. *Viz:* `euler-product`. *Go deeper:* Derivation from unique factorisation; Σ 1/p diverges.

**Accuracy checks**
- [ ] Basel: Euler announced 1734/35, rigorous follow-ups later — date carefully
- [ ] Euler product usually dated 1737 (published 1744) — check which date to quote
- [ ] Euler worked with real s only; complex s is Riemann's step — don't blur this

### 3. A Detour into Complex Numbers — `complex.html`

> Why did Riemann need to feed imaginary numbers into zeta?

**What this page explains.** Just enough complex numbers to follow the rest: the complex plane, multiplication as rotate-and-scale, what n^(−s) means when s is complex (shrink by n^(−σ), rotate by t·ln n), and how to picture a complex function using domain colouring, including how zeros and poles look.

**Why it's here.** The critical line, critical strip, and 'zeros of zeta' are all statements about the complex plane. Newcomers can't follow the hypothesis without a working picture of complex inputs and outputs; this page supplies that picture and nothing more.

**Builds on:** `zeta.html` · **Leads to:** `continuation.html`

**Intuitive layer**
- Complex numbers as points/arrows in a plane
- Multiplying = rotating and stretching
- n^(−s) for complex s is a spinning, shrinking arrow; ζ(s) is the tip of the chain
- Colour pictures of functions: zeros are where all colours meet

**Go-deeper layer**
- Euler's formula e^{iθ} = cos θ + i sin θ and why n^{−it} = e^{−it ln n}
- Holomorphic (complex-differentiable) functions and their rigidity — the setup for analytic continuation

**Sections**
- **Numbers in a plane** — Real and imaginary parts, the complex plane.
- **Multiplication as rotation** — Geometric meaning; powers of i. *Go deeper:* Euler's formula.
- **Raising n to a complex power** — Real part shrinks, imaginary part spins. *Viz:* `complex-spiral`. *Go deeper:* Why n^{−it} = e^{−it ln n}.
- **Seeing a complex function** — Domain colouring; reading zeros and poles on simple examples. Then the same functions as grid warps. *Viz:* `domain-coloring`, `grid-warp`. *Go deeper:* Holomorphic functions and why they are so rigid.

**Accuracy checks**
- [x] Keep notation consistent with later pages: s = σ + it (introduced in "Numbers in a plane")
- [x] Domain-colouring convention (hue = argument) must be stated and used identically on every page
  (stated on the page and in the glossary; one shared `colorFor`, see Shared conventions)

### 4. Extending Zeta Everywhere — `continuation.html`

> If the sum only makes sense for Re(s) > 1, what does ζ(s) even mean elsewhere?

**What this page explains.** Analytic continuation: the defining series only converges for Re(s) > 1, but there is exactly one smooth (holomorphic) way to extend ζ to the whole plane except s = 1. Covers the geometric-series analogy, the pole at s = 1, Riemann's functional equation (symmetry between s and 1 − s), the trivial zeros at −2, −4, −6, …, and an honest treatment of 'ζ(−1) = −1/12'.

**Why it's here.** The zeros RH is about live where the original series diverges. Readers must believe the extended ζ is a genuine, uniquely determined function, not a trick — otherwise the hypothesis sounds like a statement about a meaningless sum. The functional equation also explains why the line Re(s) = 1/2 is special.

**Builds on:** `complex.html` · **Leads to:** `zeros.html`

**Intuitive layer**
- 1 + x + x² + … only works for |x| < 1, but 1/(1−x) works almost everywhere and agrees with it — that's continuation
- There's only one way to continue smoothly
- A mirror: ζ's values at s and 1 − s are tied together, with the mirror at Re(s) = 1/2
- The 'easy' zeros at negative even integers

**Go-deeper layer**
- The alternating (eta) series: ζ(s) = η(s)/(1 − 2^{1−s}) extends ζ to Re(s) > 0
- The identity theorem (why continuation is unique)
- Full functional equation and the completed function ξ(s)
- Why the trivial zeros come from the Gamma/sine factor

**Sections**
- **Where the sum breaks down** — Convergence only for Re(s) > 1, and no zeros there. *Viz:* `grid-warp` on ζ. *Go deeper:* Why the image sits inside a ring.
- **A simpler example** — Geometric series vs. 1/(1−x). *Viz:* `geometric-continuation`. *Go deeper:* The identity theorem.
- **Continuing ζ** — First to Re(s) > 0 via the alternating series, then everywhere; the pole at s = 1. *Go deeper:* Eta function formula.
- **The mirror: functional equation** — Symmetry about Re(s) = 1/2. *Viz:* `domain-coloring`, `grid-warp` on the extended ζ. *Go deeper:* Full functional equation; ξ(s).
- **Trivial zeros** — Zeros at −2, −4, −6, … and why they're 'trivial'. *Go deeper:* Gamma/sine factor.
- **About −1/12** — What ζ(−1) = −1/12 does and does not mean.

**Accuracy checks**
- [x] Never write 1 + 2 + 3 + … = −1/12 as a literal equality (also a unit test)
- [x] Riemann (1859) proved the continuation and functional equation; attribute the functional equation's earlier glimpses to Euler carefully
  (E352 + Ayoub 1974; worded as "found a relation, checked it, conjectured it", with the caveat that accounts differ)
- [x] Continuation is to ℂ \ {1}; s = 1 is a simple pole

### 5. The Zeros and the Critical Line — `zeros.html`

> Where are the zeros of zeta, and what exactly does Riemann's hypothesis claim?

**What this page explains.** The statement itself. Trivial vs. non-trivial zeros; the critical strip 0 < Re(s) < 1; the symmetries that make zeros come in mirrored sets; the critical line Re(s) = 1/2; the first zero at 1/2 + 14.1347…i; how to 'see' zeros on the line via Hardy's Z-function; and how zeros are counted and checked.

**Why it's here.** This is the payoff page that the previous four pages build toward: every word in the hypothesis is now defined. It should be the most visual page, letting readers find zeros themselves.

**Builds on:** `continuation.html` · **Leads to:** `explicit-formula.html`

**Intuitive layer**
- All non-trivial zeros are known to lie in a vertical strip
- Symmetry forces them to pair up around the middle line
- RH: they don't just pair up around the line, they sit exactly on it
- Hunt for zeros: watch the curve pass through zero

**Go-deeper layer**
- Riemann–von Mangoldt formula for N(T), the number of zeros up to height T
- Hardy's Z-function and the Riemann–Siegel formula
- Gram points and Turing's method for certifying that no zeros were missed
- Why zeros in the strip come in sets {ρ, 1−ρ, ρ̄, 1−ρ̄}

**Sections**
- **Two kinds of zeros** — Trivial zeros vs. those in the critical strip. *Viz:* `critical-strip`.
- **Symmetry** — Functional equation + conjugation ⇒ mirrored zeros. *Go deeper:* The four-fold symmetry.
- **The hypothesis** — Formal statement and plain restatement.
- **Finding zeros on the line** — Z(t) sign changes; the first few zeros. *Viz:* `z-function`, `zeta-curve`. *Go deeper:* Z-function and Riemann–Siegel formula.
- **Counting and checking** — How many zeros up to height T; how computers verify none are off the line. *Go deeper:* N(T) formula; Gram points; Turing's method.

**Accuracy checks**
- [x] First zero imaginary part 14.134725… — check digits against LMFDB/Odlyzko (all 10,000 checked against LMFDB in step 4)
- [x] Distinguish 'computed to lie on the line' (rigorous) from 'computed approximately' (Platt–Trudgian vs this site's own table)
- [x] Hardy (1914) proved infinitely many zeros on the line — not 'most' (the page says "infinitely many" says nothing about the fraction)

### 6. How the Zeros Control the Primes — `explicit-formula.html`

> Why would the location of some zeros tell us anything about prime numbers?

**What this page explains.** Riemann's explicit formula: the prime-counting staircase equals a smooth main term minus a sum of oscillating corrections, one per zero. Each zero contributes a wave whose size is set by its real part; if every real part is 1/2, the error in the Prime Number Theorem is as small as it can be (about √x · ln x).

**Why it's here.** This answers the 'so what?' that every reader carries from the Primes page: it shows concretely, with a reconstruction they can watch, that the zeros are the primes in disguise. It turns RH from a curiosity about a function into a statement about primes.

**Builds on:** `primes.html`, `zeros.html` · **Leads to:** `history.html`

**Intuitive layer**
- Start with the smooth curve, add the waves from zeros one by one, watch the staircase appear
- Each zero is a 'harmonic' of the primes (flag this as analogy, not mechanism)
- A zero off the line would create a wave that grows too fast — a bigger error

**Go-deeper layer**
- von Mangoldt's explicit formula for ψ(x) = x − Σ x^ρ/ρ − ln 2π − ½ ln(1 − x^{−2})
- Riemann's R(x) and its relation to π(x)
- von Koch (1901): RH ⇔ π(x) = Li(x) + O(√x ln x)
- Why Re(ρ) controls the size of x^ρ

**Sections**
- **The recipe** — Main term plus one correction per zero, stated in words. *Go deeper:* von Mangoldt's formula for ψ(x).
- **Watching it work** — Reconstruction with N zeros. *Viz:* `explicit-formula`, `prime-staircase`.
- **Why the real part matters** — |x^ρ| = x^{Re ρ}: zeros on the line give the smallest possible waves.
- **RH as a statement about primes** — The error-term equivalence. *Go deeper:* von Koch's theorem; Riemann's R(x).

**Accuracy checks**
- [x] Riemann sketched the formula in 1859; von Mangoldt proved it rigorously in 1895 (Riemann's was for Π; the page says so)
- [x] The 'music of the primes' framing is a metaphor — label it
- [x] Be precise about which function (π, Π, ψ) each formula refers to

### 7. The Story of the Problem — `history.html`

> Who asked this question, and what has happened in the 165+ years since?

**What this page explains.** A narrative timeline: Euler; Gauss and Legendre; Dirichlet and Chebyshev; Riemann's 1859 eight-page paper and its 'very probably' remark; Hadamard and de la Vallée Poussin (1896); Hilbert's 8th problem (1900); Hardy (1914); Siegel's discovery of Riemann's unpublished computations (1932); Turing's computer checks; Selberg, Levinson, Conrey; Montgomery and Dyson (1972); the Clay Millennium Prize (2000).

**Why it's here.** The problem's age and the slow, hard-won progress are part of why it matters. History also provides the human context newcomers use to anchor the abstract material, and it gives credit accurately.

**Builds on:** `explicit-formula.html` · **Leads to:** `evidence.html`

**Intuitive layer**
- Riemann wrote one paper on number theory, and it set the agenda for 160+ years
- The hypothesis was a side remark
- Progress has come in small, hard steps

**Go-deeper layer**
- Riemann's Nachlass and the Riemann–Siegel formula
- Excerpts (in translation) from the 1859 paper

**Sections**
- **Before Riemann** — Euler, Gauss, Legendre, Dirichlet, Chebyshev.
- **1859: Riemann's paper** — Context (Berlin Academy membership), contents, the famous remark. *Go deeper:* Translated excerpts.
- **Proving the Prime Number Theorem (1896)** — Hadamard and de la Vallée Poussin.
- **The twentieth century** — Hilbert 1900, Hardy 1914, Siegel 1932, Selberg, Turing, Levinson, Conrey, Montgomery–Dyson. *Viz:* `verification-history`. *Go deeper:* Riemann's Nachlass.
- **A million-dollar problem** — Clay Millennium Prize, 2000; current status.

**Accuracy checks**
- [x] Every date, name and quote needs a source (see resources page); quote Riemann only from a reputable translation (every dated paragraph/entry carries a cite, enforced by `tests/history.test.mjs`; all quotes from Wilkins 1998, checked word for word against EZeta.tex)
- [x] Don't repeat apocryphal stories (e.g. dramatic claims about Riemann's papers being burned) without sourcing and flagging (housekeeper story given once, sourced to Wikipedia, flagged as lacking a first-hand source; "lost proofs" claims explicitly rejected)
- [x] Paper title: 'Ueber die Anzahl der Primzahlen unter einer gegebenen Grösse' (as in Wilkins's title page; tested)

### 8. What We Know — and What We Don't — `evidence.html`

> Isn't it basically true already? What has actually been proved?

**What this page explains.** The honest state of the art: trillions of zeros verified on the line; a positive proportion (over 40%) proved to be on the line; zero-free regions near Re(s) = 1; density estimates showing most zeros are near the line; recent progress (e.g. Guth–Maynard 2024); and the striking gap — we cannot even rule out zeros arbitrarily close to Re(s) = 1. Also why numerical evidence, however vast, isn't a proof here.

**Why it's here.** Readers naturally ask whether RH is 'basically settled'. Separating evidence from proof, and stating precisely what is known, is central to the accuracy bar and protects against the common overstatements found online.

**Builds on:** `zeros.html`, `history.html` · **Leads to:** `why-it-matters.html`

**Intuitive layer**
- Computers have checked trillions of zeros — all on the line
- Mathematicians have proved a big fraction lie on the line, but not all
- Proved: no zeros on the edge Re(s) = 1 (that's the PNT); not proved: a zero-free band of any fixed width
- Why big numbers can fool us: Skewes-type phenomena

**Go-deeper layer**
- Classical and Vinogradov–Korobov zero-free regions
- Proportion results: Selberg, Levinson (1/3), Conrey (2/5), later improvements
- Zero-density estimates, the density hypothesis, and Guth–Maynard's improvement of Ingham's bound
- Rigorous verification (e.g. Platt–Trudgian 2021) vs. large non-rigorous computations

**Sections**
- **Numerical evidence** — How many zeros have been checked and how. *Viz:* `verification-history`. *Go deeper:* Rigorous vs. non-rigorous computations.
- **Proven: many zeros on the line** — Positive-proportion results. *Go deeper:* Mollifier method; proportion records.
- **Proven: regions with no zeros** — Zero-free region near Re(s) = 1. *Viz:* `critical-strip`. *Go deeper:* Vinogradov–Korobov.
- **Proven: most zeros are near the line** — Density estimates; recent progress. *Go deeper:* Density hypothesis; Guth–Maynard.
- **Why evidence isn't proof** — Skewes-type examples; slowly growing quantities.
- **Claimed proofs** — Brief, neutral note that many proofs have been claimed, none accepted.

**Accuracy checks**
- [x] Date-stamp the page ('as of …') — records change (as of 26 November 2026)
- [x] Cite every record (verification height, proportion, density exponent) to a paper
- [x] Don't name or rate specific individuals' claimed proofs. *Amended 2026-11-26 by the site owner:*
  the Alpöge proof (Lean-verified, certified by the Lean FRO and Mathlib) and the Alpöge–Furman 2/3
  result are named, factually, with no rating beyond what the sources say. The rule still applies to
  all other claimed proofs.

### 9. Why It Matters — `why-it-matters.html`

> What would change if someone proved (or disproved) it?

**What this page explains.** Consequences and equivalent forms: the sharpest possible error term for counting primes and bounds on prime gaps; surprisingly elementary equivalent statements (Mertens function, Robin's inequality, Lagarias's harmonic-number criterion); the many theorems already proved 'assuming RH/GRH'; and a correction of the common myth that a proof would break internet cryptography.

**Why it's here.** Answers the reader's 'so what?' beyond prime counting and shows RH's reach across mathematics. Equivalent forms give newcomers versions of RH they can test themselves; the cryptography section corrects a widespread misconception.

**Builds on:** `explicit-formula.html`, `evidence.html` · **Leads to:** `connections.html`

**Intuitive layer**
- RH would mean primes are spread as evenly as randomness allows
- You can state RH using only divisors of whole numbers (Robin)
- Hundreds of results are 'conditional on RH'
- No, it wouldn't break RSA

**Go-deeper layer**
- Mertens function and RH ⇔ M(x) = O(x^{1/2+ε})
- Robin (1984) and Lagarias (2002) criteria
- The Generalized Riemann Hypothesis and a conditional theorem (e.g. Miller's primality test)
- Prime gaps under RH: Cramér's O(√p ln p) bound

**Sections**
- **Primes as regular as possible** — Error term, primes in short intervals. *Go deeper:* Cramér's bound under RH.
- **RH without zeta** — Mertens function and Robin's inequality. *Viz:* `mertens`, `robin`. *Go deeper:* Robin and Lagarias criteria.
- **A foundation for other theorems** — Conditional results; GRH. *Go deeper:* GRH and Miller's test.
- **Myths** — Cryptography and other overstatements.

**Accuracy checks**
- [x] State the cryptography point carefully: RSA's security rests on factoring being hard; no known route from an RH proof to fast factoring (Amit 2021)
- [x] Robin's inequality: σ(n) < e^γ n ln ln n for all n > 5040 — verify the exact statement and threshold (Robin 1984; RH ⇒ holds for n ≥ 5041, RH false ⇒ infinitely many failures; the 26 failures for 3 ≤ n ≤ 5040 computed and tested)
- [x] Mertens conjecture (|M(x)| < √x) is false (Odlyzko–te Riele 1985) — don't confuse it with the RH equivalent (separate paragraph; Littlewood 1912 for the equivalent)

### 10. Wider Connections — `connections.html`

> Why do physicists and other mathematicians care about these zeros?

**What this page explains.** Montgomery's pair-correlation work and the 1972 tea-time conversation with Freeman Dyson; Odlyzko's computations matching random-matrix (GUE) statistics; the Hilbert–Pólya idea that zeros might be energy levels of a quantum system; generalizations (Dirichlet L-functions, GRH); and the analogue for curves over finite fields, which has been proved (Weil; Deligne).

**Why it's here.** Shows RH is a hub of modern mathematics and physics, and that an analogue has actually been proved — a source of hope and of proof strategies. Must clearly separate established results from speculative programmes.

**Builds on:** `zeros.html` · **Leads to:** `resources.html`

**Intuitive layer**
- Gaps between zeros look like gaps between energy levels of heavy atoms
- Maybe the zeros are the 'spectrum' of something — nobody knows what
- A cousin of RH, in a world with finitely many numbers, has been proved

**Go-deeper layer**
- Montgomery's pair-correlation function 1 − (sin πu / πu)²
- Hilbert–Pólya conjecture; Berry–Keating proposals (speculative)
- Dirichlet L-functions and GRH
- Weil conjectures: RH for curves (Weil, 1940s) and varieties (Deligne, 1974)

**Sections**
- **A chance meeting** — Montgomery, Dyson, and random matrices. *Go deeper:* Pair-correlation function.
- **Odlyzko's experiments** — Spacing statistics at great heights. *Viz:* `zero-spacing`.
- **Zeros as a spectrum?** — Hilbert–Pólya and physics-inspired approaches. *Go deeper:* Berry–Keating (speculative).
- **Cousins of RH** — GRH and L-functions. *Go deeper:* Dirichlet L-functions.
- **A version that's been proved** — RH for curves/varieties over finite fields. *Go deeper:* Weil conjectures and Deligne.

**Accuracy checks**
- [x] The Montgomery–Dyson tea anecdote is well documented — tell it plainly, no embellishment (IAS Letter 2013; Montgomery's own account via Watkins; April 1972, Chowla's introduction. Hayes's blackboard scene left out as embellished)
- [x] Hilbert–Pólya attribution is itself uncertain (no written source from either) — say so (Pólya's 1982 letter to Odlyzko; Hellinger→Weil second-hand; first in print Montgomery 1973)
- [x] Label speculative programmes as speculative (bold "This is speculation."; Berry–Keating go-deeper titled speculative; Connes described as unproved by that route)

### 11. Glossary and Further Reading — `resources.html`

> Where can I look up a term, check a claim, or go further?

**What this page explains.** A glossary of every technical term used on the site (with stable anchors other pages link to), a notation reference, a curated reading list at several levels, primary sources (Riemann's paper in translation, the Clay problem description), and data sources for zeros.

**Why it's here.** Supports both audiences: newcomers can look up any term without leaving the flow, and enthusiasts can verify claims and go further. It is also where the site's accuracy bar becomes visible — every page's claims trace back to sources listed here.

**Builds on:** — · **Leads to:** —

**Intuitive layer**
- Short glossary definitions in plain language

**Go-deeper layer**
- Formal definitions next to each glossary entry
- Notation table (s = σ + it, ρ, π(x), ψ(x), Li(x), N(T), …)

**Sections**
- **Glossary** — One anchor per term (e.g. #critical-line); grows as pages are built. *Go deeper:* Formal definitions.
- **Notation** — Symbols used across the site.
- **Reading list** — Popular (Derbyshire, du Sautoy, Sabbagh), intermediate (Mazur & Stein), technical (Edwards, Titchmarsh).
- **Sources, by page** — One entry per cited claim, with stable `#src-…` anchors; added by each page's build step (started in step 5).
- **Primary sources and data** — Riemann 1859 translation; Clay/Bombieri problem statement; LMFDB and Odlyzko zero tables.

**Accuracy checks**
- [x] Check every bibliographic detail (authors, editions, years). Each page's entries were checked in
  its own step. Step 16 checked the reading list and every citation flagged "from memory" (zero counts in the
  verification table excepted; they are credited to Wikipedia). Two entries
  still say on the page that they weren't checked against the original: Cramér's volume details, and
  the E352 text (via Ayoub).
- [x] Link to stable URLs; note licences for any zero data reused in visualizations. No outside zero data
  is reused, and LMFDB's CC BY-SA is noted.
