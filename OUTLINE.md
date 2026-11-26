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
| 2 | Math core: `js/math/complex.js`, `js/math/primes.js` + tests | 1 | |
| 3 | Zeta: `js/math/zeta.js` + tests | 2 | |
| 4 | Zeros data: `tools/compute-zeros.mjs` → `data/zeros.json` + tests | 3 | |
| 5 | `primes.html` (+ `sieve`, `prime-staircase`) | 2 | |
| 6 | `zeta.html` (+ `partial-sums`, `euler-product`) | 2, 5 | |
| 7 | `complex.html` (+ `complex-spiral`, `domain-coloring`) | 3, 6 | |
| 8 | `continuation.html` (+ `geometric-continuation`; `domain-coloring` on ζ) | 7 | |
| 9 | `zeros.html` (+ `z-function`, `zeta-curve`, `critical-strip`) | 4, 8 | |
| 10 | `explicit-formula.html` (+ `explicit-formula`) | 4, 9 | |
| 11 | `evidence.html` (+ `verification-history`; zero-free overlay on `critical-strip`) | 9 | |
| 12 | `why-it-matters.html` (+ `mertens`, `robin`) | 2, 10 | |
| 13 | `connections.html` (+ `zero-spacing`) | 4, 9 | |
| 14 | `history.html` (reuses `verification-history`) | 11 | |
| 15 | `index.html` (reuses `critical-strip`) | 5–14 | |
| 16 | `resources.html` finalised + full-site review | all | |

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
   human or Claude in Chrome to look at it; the cleanup diagnostics are automatic.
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

### Step 5 — `primes.html`

**Verify** (plus the Definition of done):
- `sieve`: running it to 100 leaves exactly 25 unmarked numbers.
- `prime-staircase`: the readout at x = 1000 shows π(x) = 168. The Li(x) curve stays above π(x)
  over the whole range shown and fits more closely than x/ln x.

### Step 6 — `zeta.html`

**Verify:**
- `partial-sums`: at s = 2 the sum settles to 1.6449… At s = 1 it keeps growing, roughly like
  ln N, with no apparent limit.
- `euler-product`: at s = 2 the partial sum (N = 1000) and the partial product (primes ≤ 1000)
  agree with π²/6 to 3 decimal places.

### Step 7 — `complex.html`

**Verify:**
- `complex-spiral`: the tip of the chain at s = 2 lands on 1.645 + 0i, and at s = 2 + 3i it
  matches `zeta.js` to 3 decimal places.
- `domain-coloring` on test functions: z² − 1 shows zeros at ±1, each a single colour cycle; 1/z
  shows a pole with the cycle reversed; the colour legend matches the convention under Shared
  conventions.

### Step 8 — `continuation.html`

**Verify:**
- `geometric-continuation`: at x = 0.5 the partial sums approach 2; at x = 2 they diverge while
  1/(1 − x) = −1 is shown.
- `domain-coloring` on ζ: pole at s = 1; trivial zeros visible at −2, −4, −6; the first
  non-trivial zeros sit at 1/2 ± 14.13i; the image is mirror-symmetric across the real axis.
- The page never states 1 + 2 + 3 + … = −1/12 as a literal equality. Grep for "−1/12" and "-1/12"
  and read each hit.

### Step 9 — `zeros.html`

**Verify:**
- `z-function`: the sign changes in the plot line up with `data/zeros.json`, and the hover readout
  at the first zero is within 0.01 of 14.1347.
- `zeta-curve`: at σ = 0.5 the curve passes through the origin near t ≈ 14.13; at σ = 0.6 it
  visibly misses.
- `critical-strip`: the zeros plotted come from `data/zeros.json` at the correct heights; the
  trivial zeros, the pole and the critical line are labelled.

### Step 10 — `explicit-formula.html`

**Verify:**
- Unit test: the reconstruction of ψ(x) from the first N zeros approaches the exact ψ(x) (from
  `primes.js`) as N grows. Mean absolute error over 2 ≤ x ≤ 100 decreases from N = 10 to 100 to
  1000.
- `explicit-formula`: with N = 0 only the smooth term shows; as N grows, the steps appear at prime
  powers.
- The page states which of π, Π or ψ each formula is about.

### Step 11 — `evidence.html`

**Verify:**
- `verification-history`: its data lives in a JSON or JS file in which every entry has a `source`
  field. A unit test fails if any entry is missing one.
- `critical-strip` with the zero-free overlay: the region is drawn from the formula cited on the
  page (with constants), not by eye.
- The page carries an "as of <date>" stamp, and every record (verification height, proportion on
  the line, density exponent) cites a paper.

### Step 12 — `why-it-matters.html`

**Verify:**
- `mertens`: the readout at x = 1000 matches `primes.js`, and the ±√x envelope is drawn.
- `robin`: the violation at n = 5040 is visible, and no n in the plotted range above 5040 violates
  the inequality. Add a unit test checking 5041 ≤ n ≤ 10⁵.
- The cryptography paragraph has been checked against a source. The Mertens conjecture
  (disproved) is clearly distinguished from the RH-equivalent bound.

### Step 13 — `connections.html`

**Verify:**
- `zero-spacing`: the normalised spacings have a mean in [0.95, 1.05] (unit test), and the
  prediction curve integrates to 1.
- If the GUE curve uses the Wigner surmise, the caption says it is an approximation.
- Every speculative programme (Hilbert–Pólya, Berry–Keating) is labelled as speculative in the
  text.

### Step 14 — `history.html`

**Verify:**
- Every date, name and quotation has a source. Riemann is quoted only from a named translation.
- Cross-check: dates mentioned on other pages (1737, 1859, 1896, 1900, 1914, 2000, …) agree with
  this page. Grep every page for each year.

### Step 15 — `index.html`

**Verify:**
- The roadmap has one card per finished page, in reading order, and each card's guiding question
  matches the page's lede.
- After this step check-site reports **0 pending** apart from `resources.html`.

### Step 16 — `resources.html` and full-site review

**Verify:**
- check-site reports **12 finished, 0 pending**.
- Every glossary anchor is linked from at least one page, and every link into the glossary
  resolves. Add both checks to check-site.
- A full click-through of the site in reading order using only the pager, with no dead ends.
- Repeat the 375 px, dark mode and console checks on every page.
- Deploy to a static host (e.g. GitHub Pages) and repeat the console check there, to catch any
  path or case-sensitivity issues that the local server on Windows hides.

## Shared conventions

- **Math rendering:** KaTeX 0.16.11 via jsDelivr with auto-render; inline `\( … \)`, display `\[ … \]`.
  Already wired into every page via `js/site.js`.
- **Notation:** s = σ + it; ρ = a non-trivial zero; π(x), ψ(x), Li(x), N(T). Use it identically everywhere.
- **Layering:** main text needs no prior math; rigour goes in `<details class="go-deeper">`.
- **Visualizations:** one file per viz in `visualizations/`, each exporting
  `mount(container, options) → { destroy() }` (see `visualizations/README.md`). Pages mount them
  into `<figure class="viz" data-viz="…">`.
- **Domain colouring:** hue = argument, brightness = modulus; same convention on every page.
- **Shared chrome:** header nav and footer are duplicated in each HTML file — if you add or rename
  a page, update the nav in all of them.

## Visualization registry

| File | Shows | Used on |
|------|-------|---------|
| `visualizations/sieve.js` | **Sieve of Eratosthenes** — Primes as what's left after crossing out multiples; why they are the 'atoms' of multiplication. | primes |
| `visualizations/prime-staircase.js` | **Prime-counting staircase** — π(x) against x/ln x and Li(x), zoomable from x≈100 to x≈10^7: jagged up close, smooth from afar; Li(x) is the better fit. | primes, explicit-formula |
| `visualizations/partial-sums.js` | **Partial sums of Σ 1/n^s** — Slider for real s: the sum diverges at s = 1 and converges for s > 1 (e.g. to π²/6 at s = 2). | zeta |
| `visualizations/euler-product.js` | **Sum vs. Euler product** — Partial sums over integers and partial products over primes converging to the same ζ(s). | zeta |
| `visualizations/complex-spiral.js` | **Arrows in the complex plane** — Each term n^(−s) drawn as a rotated, shrunk arrow; their head-to-tail chain spirals toward ζ(s) when Re(s) > 1. | complex |
| `visualizations/domain-coloring.js` | **Domain-coloring explorer** — Colour = angle, brightness = size. Teaches how to read zeros and poles on simple functions (complex page), then shows ζ itself (continuation page). | complex, continuation |
| `visualizations/geometric-continuation.js` | **Continuing 1 + x + x² + …** — Partial sums agree with 1/(1−x) inside |x| < 1 and blow up outside, while 1/(1−x) carries on: the model case of analytic continuation. | continuation |
| `visualizations/z-function.js` | **Hardy Z-function** — Real-valued Z(t) along the critical line; every sign change is a zero of ζ on the line. Pan along t, zeros marked. | zeros |
| `visualizations/zeta-curve.js` | **The image of a vertical line** — Trace ζ(σ+it) as t increases, σ on a slider: at σ = 1/2 the curve keeps passing through 0; nearby σ it misses. | zeros |
| `visualizations/critical-strip.js` | **Map of the critical strip** — The s-plane with pole, trivial zeros, critical strip, critical line, and computed non-trivial zeros; optional overlay of the proven zero-free region. | index, zeros, evidence |
| `visualizations/explicit-formula.js` | **Primes rebuilt from zeros** — ψ(x) (or π(x)) reconstructed from the main term plus the first N zero contributions; slider for N sharpens the staircase. | explicit-formula |
| `visualizations/verification-history.js` | **How far we've checked** — Log-scale chart of how many zeros (or what height) were verified on the line, by year, from Riemann's own few to today. | history, evidence |
| `visualizations/mertens.js` | **Mertens function walk** — M(x) = Σ μ(n) behaves like a random walk; RH ⇔ it stays within x^(1/2+ε). Plot against ±√x. | why-it-matters |
| `visualizations/robin.js` | **Robin's inequality** — σ(n)/(n ln ln n) for n up to some bound against the line e^γ; RH ⇔ the inequality holds for every n > 5040. | why-it-matters |
| `visualizations/zero-spacing.js` | **Spacing between zeros** — Histogram of normalized gaps between consecutive zeros vs. the GUE random-matrix prediction and vs. purely random (Poisson) gaps. | connections |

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
- [ ] 'Interesting zeros' must be clearly glossed as non-trivial zeros; don't imply the trivial zeros are on the line
- [ ] Clay prize: announced 2000, US$1 million; don't overstate what a proof would 'unlock'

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
- **Seeing a complex function** — Domain colouring; reading zeros and poles on simple examples. *Viz:* `domain-coloring`. *Go deeper:* Holomorphic functions and why they are so rigid.

**Accuracy checks**
- [ ] Keep notation consistent with later pages: s = σ + it
- [ ] Domain-colouring convention (hue = argument) must be stated and used identically on every page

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
- **Where the sum breaks down** — Convergence only for Re(s) > 1.
- **A simpler example** — Geometric series vs. 1/(1−x). *Viz:* `geometric-continuation`. *Go deeper:* The identity theorem.
- **Continuing ζ** — First to Re(s) > 0 via the alternating series, then everywhere; the pole at s = 1. *Go deeper:* Eta function formula.
- **The mirror: functional equation** — Symmetry about Re(s) = 1/2. *Viz:* `domain-coloring`. *Go deeper:* Full functional equation; ξ(s).
- **Trivial zeros** — Zeros at −2, −4, −6, … and why they're 'trivial'. *Go deeper:* Gamma/sine factor.
- **About −1/12** — What ζ(−1) = −1/12 does and does not mean.

**Accuracy checks**
- [ ] Never write 1 + 2 + 3 + … = −1/12 as a literal equality
- [ ] Riemann (1859) proved the continuation and functional equation; attribute the functional equation's earlier glimpses to Euler carefully
- [ ] Continuation is to ℂ \ {1}; s = 1 is a simple pole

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
- [ ] First zero imaginary part 14.134725… — check digits against LMFDB/Odlyzko
- [ ] Distinguish 'computed to lie on the line' (rigorous) from 'computed approximately'
- [ ] Hardy (1914) proved infinitely many zeros on the line — not 'most'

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
- [ ] Riemann sketched the formula in 1859; von Mangoldt proved it rigorously in 1895
- [ ] The 'music of the primes' framing is a metaphor — label it
- [ ] Be precise about which function (π, Π, ψ) each formula refers to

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
- [ ] Every date, name and quote needs a source (see resources page); quote Riemann only from a reputable translation
- [ ] Don't repeat apocryphal stories (e.g. dramatic claims about Riemann's papers being burned) without sourcing and flagging
- [ ] Paper title: 'Ueber die Anzahl der Primzahlen unter einer gegebenen Grösse'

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
- [ ] Date-stamp the page ('as of …') — records change
- [ ] Cite every record (verification height, proportion, density exponent) to a paper
- [ ] Don't name or rate specific individuals' claimed proofs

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
- [ ] State the cryptography point carefully: RSA's security rests on factoring being hard; no known route from an RH proof to fast factoring
- [ ] Robin's inequality: σ(n) < e^γ n ln ln n for all n > 5040 — verify the exact statement and threshold
- [ ] Mertens conjecture (|M(x)| < √x) is false (Odlyzko–te Riele 1985) — don't confuse it with the RH equivalent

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
- [ ] The Montgomery–Dyson tea anecdote is well documented — tell it plainly, no embellishment
- [ ] Hilbert–Pólya attribution is itself uncertain (no written source from either) — say so
- [ ] Label speculative programmes as speculative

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
- **Primary sources and data** — Riemann 1859 translation; Clay/Bombieri problem statement; LMFDB and Odlyzko zero tables.

**Accuracy checks**
- [ ] Check every bibliographic detail (authors, editions, years)
- [ ] Link to stable URLs; note licences for any zero data reused in visualizations
