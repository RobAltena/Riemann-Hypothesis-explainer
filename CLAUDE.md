# Riemann Hypothesis Explainer

A website that explains the Riemann Hypothesis to a broad audience, layering depth so a
curious newcomer and a math enthusiast can both get something out of it.

## Goals

- Explain what the Riemann Hypothesis says, why it matters, and what's known about it.
- Serve two audiences in the same pages: start every topic intuitive (analogy, visuals,
  minimal notation), then let readers go deeper into real rigor if they want to
  (expandable "go deeper" sections, not separate tracks).
- Balance interactive visualizations (zeta function plots, critical line, zero-finding)
  with solid written narrative and historical context — neither should be an afterthought.

## Tech stack

- Static HTML/CSS/JS. No build step, no framework, no bundler.
- Deployable as-is to any static host (GitHub Pages, Netlify, Cloudflare Pages).
- Use plain `<canvas>` or inline SVG for visualizations. Only reach for a small focused
  library (e.g. a plotting library loaded via CDN) if hand-rolling the math/rendering
  would be genuinely painful — don't add a library for convenience alone.
- Vanilla JS modules (`<script type="module">`), split by page/feature, no transpilation.

## Target devices

- Desktop/laptop browsers are the priority. Design and tune layouts and visualizations for those.
- Phones are best-effort: pages must stay usable at 375px (no horizontal scroll, nothing broken,
  which `tools/browser-check.mjs` still enforces), but don't spend effort optimizing visualizations
  or layouts for small screens. The title page shows a small-screen-only note saying so
  (`.small-screen-note` in `index.html`).

## Structure conventions

- One HTML file per major topic/page; shared chrome (nav, footer) duplicated or templated
  simply — no templating engine.
- Keep math rendering consistent: pick one approach (e.g. KaTeX via CDN) and use it
  everywhere notation appears, in both the simple and "go deeper" content.
- Visualizations live in their own JS files under a `visualizations/` or similar
  directory, each self-contained and mountable into a `<canvas>`/`<svg>` container so
  they can be reused across pages.

## Content/accuracy bar

- This is a math explainer — correctness matters more than polish. Don't state a result,
  analogy, or historical claim without being confident it's accurate; flag uncertainty
  rather than smoothing over it.
- Prefer standard, well-sourced framings of the Riemann Hypothesis (zeta function,
  analytic continuation, critical line, prime counting connection) over novel or
  simplified-to-the-point-of-wrong explanations.
- Historical/biographical claims (Riemann, later mathematicians, prize history) should be
  accurate — don't embellish for narrative effect.

## What NOT to do

- Don't introduce a frontend framework or build tooling — the static stack is a deliberate
  choice, not a placeholder.
- Don't write a single monolithic "explainer" page — favor the layered-depth structure
  (intuitive first, rigor on demand) over one-size-fits-all walls of text.
- Don't add visualizations that are decorative only — each one should illustrate a
  specific concept the surrounding text is explaining.

## Site plan

`OUTLINE.md` is the page-by-page plan (reading order, build order, per-page briefs, visualization
registry, accuracy checks). Each HTML page starts as a skeleton with an `<aside class="page-brief">`
describing what the page explains and why; read the page's OUTLINE entry before building it, and
delete the brief once the page is written.

## Dev commands (Node only, no dependencies, not part of the deployed site)

- `node tools/serve.mjs` — preview at http://localhost:8000. Opening a page from disk (`file://`) renders
  text and math, but the interactive figures need HTTP (browsers block ES modules on `file://`)
- `node --test "tests/*.test.mjs"` — unit tests
- `node tools/check-site.mjs` — links, anchors, nav consistency, pager order, glossary links, placeholders on finished pages
- `node tools/browser-check.mjs` — headless Chrome/Edge: console errors, KaTeX, 375px overflow,
  dark mode, visualization mount/destroy cleanup, and per-viz behaviour checks from
  `tests/browser-expectations.mjs`
- `node tools/screenshot.mjs <page> <out.png> [--width 375] [--dark] [--selector css] [--open]` — look at a layout (`--open` expands every go-deeper)
