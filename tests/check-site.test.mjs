// Tests for tools/check-site.mjs: the real site passes, and each kind of breakage is caught.
// Run: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkSite } from "../tools/check-site.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Copy the site into a temp dir, apply `mutate(dir)`, run the checker, clean up. */
function checkMutated(mutate) {
  const dir = mkdtempSync(join(tmpdir(), "rh-site-"));
  try {
    cpSync(ROOT, dir, { recursive: true, filter: (src) => !/[\\/](\.git|node_modules)([\\/]|$)/.test(src) });
    mutate(dir);
    return checkSite(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const edit = (dir, file, fn) => writeFileSync(join(dir, file), fn(readFileSync(join(dir, file), "utf8")));
const hasError = (result, ...parts) => result.errors.some((e) => parts.every((p) => e.includes(p)));

/** Turn a skeleton page into a "finished" one: no brief, no todos, no viz placeholders. */
const finishPage = (html) =>
  html
    .replace(/<aside class="page-brief">[\s\S]*?<\/aside>/, "")
    .replace(/<p class="todo">[\s\S]*?<\/p>/g, "<p>Written.</p>")
    .replace(/<div class="viz-placeholder">[\s\S]*?<\/div>/g, "");

test("the real site passes with no errors", () => {
  const { errors, pages } = checkSite(ROOT);
  assert.deepEqual(errors, []);
  assert.equal(pages.length, 12);
});

test("a broken link is reported, naming the file", () => {
  const r = checkMutated((d) => edit(d, "zeta.html", (h) => h.replace('href="primes.html"', 'href="primse.html"')));
  assert.ok(hasError(r, "zeta.html", "broken link: primse.html"), r.errors.join("\n"));
});

test("a broken anchor is reported", () => {
  const r = checkMutated((d) => edit(d, "zeta.html", (h) => h.replace("</main>", '<a href="primes.html#no-such-id">x</a></main>')));
  assert.ok(hasError(r, "zeta.html", "broken anchor: primes.html#no-such-id"), r.errors.join("\n"));
});

test("a link whose case differs from the file on disk is reported", () => {
  const r = checkMutated((d) => edit(d, "zeta.html", (h) => h.replace("</main>", '<a href="Primes.html">x</a></main>')));
  assert.ok(hasError(r, "zeta.html", "Primes.html"), r.errors.join("\n"));
});

test("a root-relative link is reported", () => {
  const r = checkMutated((d) => edit(d, "zeta.html", (h) => h.replace("</main>", '<a href="/primes.html">x</a></main>')));
  assert.ok(hasError(r, "zeta.html", "root-relative"), r.errors.join("\n"));
});

test("a nav that differs between pages is reported", () => {
  const r = checkMutated((d) => edit(d, "zeta.html", (h) => h.replace(">Primes</a>", ">Prime numbers</a>")));
  assert.ok(hasError(r, "zeta.html", "site nav differs"), r.errors.join("\n"));
});

test("a page that marks the wrong nav link as current is reported", () => {
  const r = checkMutated((d) =>
    edit(d, "zeta.html", (h) => h.replace(' aria-current="page"', "").replace('href="primes.html">', 'href="primes.html" aria-current="page">')),
  );
  assert.ok(hasError(r, "zeta.html", 'marks "primes.html" as the current page'), r.errors.join("\n"));
});

test("an external script not on the allow-list is reported", () => {
  const r = checkMutated((d) =>
    edit(d, "zeta.html", (h) => h.replace("</head>", '<script src="https://example.com/x.js"></script></head>')),
  );
  assert.ok(hasError(r, "zeta.html", "not on the allow-list", "example.com"), r.errors.join("\n"));
});

test("mixed KaTeX versions are reported", () => {
  const r = checkMutated((d) => edit(d, "zeta.html", (h) => h.replaceAll("katex@0.16.11", "katex@0.16.9")));
  assert.ok(hasError(r, "mixed KaTeX versions"), r.errors.join("\n"));
});

test("a data-viz id missing from the registry is reported", () => {
  const r = checkMutated((d) => edit(d, "zeta.html", (h) => h.replace('data-viz="partial-sums"', 'data-viz="not-registered"')));
  assert.ok(hasError(r, "zeta.html", 'data-viz="not-registered"', "registry"), r.errors.join("\n"));
});

test("a duplicate id is reported", () => {
  const r = checkMutated((d) => edit(d, "zeta.html", (h) => h.replace("</main>", '<p id="the-euler-product">dup</p></main>')));
  assert.ok(hasError(r, "zeta.html", 'duplicate id "the-euler-product"'), r.errors.join("\n"));
});

// The tests below don't rely on any real page being a skeleton or being finished (that changes as
// the site is built). They plant their own fixture: a registered viz id and markup on one page.
const PAGE = "zeta.html";
const FIXTURE = "fixture-viz";
const register = (d) =>
  appendFileSync(join(d, "OUTLINE.md"), "\n| `visualizations/" + FIXTURE + ".js` | **Fixture**: test only | tests |\n");
const removeBrief = (h) => h.replace(/<aside class="page-brief">[\s\S]*?<\/aside>/, "");
const append = (html) => (h) => h.replace("</article>", html + "</article>");
const fixtureFigure = `<figure class="viz" data-viz="${FIXTURE}"></figure>`;
const fixturePlaceholders = `<p class="todo">TODO: x</p><figure class="viz" data-viz="${FIXTURE}"><div class="viz-placeholder">x</div></figure>`;
/** Stub every visualization the page uses that doesn't exist yet (never overwrites real ones). */
const stubMissingViz = (d, page) => {
  for (const [, id] of readFileSync(join(d, page), "utf8").matchAll(/data-viz="([^"]+)"/g)) {
    const p = join(d, "visualizations", `${id}.js`);
    if (!existsSync(p)) writeFileSync(p, "export function mount() { return { destroy() {} }; }\n");
  }
};

test("removing the brief while placeholders remain is reported", () => {
  const r = checkMutated((d) => {
    register(d);
    edit(d, PAGE, (h) => append(fixturePlaceholders)(removeBrief(h)));
  });
  assert.ok(hasError(r, PAGE, 'class="todo"'), r.errors.join("\n"));
  assert.ok(hasError(r, PAGE, "viz-placeholder"), r.errors.join("\n"));
  assert.equal(r.pages.find((p) => p.file === PAGE).finished, true);
});

test("a finished page whose visualization file is missing is reported", () => {
  const r = checkMutated((d) => {
    register(d);
    edit(d, PAGE, (h) => append(fixtureFigure)(finishPage(h)));
  });
  assert.ok(hasError(r, PAGE, `visualizations/${FIXTURE}.js doesn't exist`), r.errors.join("\n"));
});

test("a finished page whose visualization doesn't export mount() is reported", () => {
  const r = checkMutated((d) => {
    register(d);
    edit(d, PAGE, (h) => append(fixtureFigure)(finishPage(h)));
    writeFileSync(join(d, `visualizations/${FIXTURE}.js`), "export function draw() {}\n");
  });
  assert.ok(hasError(r, `visualizations/${FIXTURE}.js does not export mount()`), r.errors.join("\n"));
});

test("a correctly finished page passes and counts as finished", () => {
  const r = checkMutated((d) => {
    edit(d, PAGE, finishPage);
    stubMissingViz(d, PAGE);
  });
  assert.deepEqual(r.errors, []);
  assert.equal(r.pages.find((p) => p.file === PAGE).finished, true);
});

test("an unfinished page (brief present) may keep its placeholders", () => {
  const r = checkMutated((d) => {
    register(d);
    edit(d, PAGE, (h) => {
      const withBrief = h.includes('class="page-brief"') ? h : h.replace("<article>", '<article><aside class="page-brief">brief</aside>');
      return append(fixturePlaceholders)(withBrief);
    });
  });
  assert.deepEqual(r.errors, []);
  assert.equal(r.pages.find((p) => p.file === PAGE).finished, false);
});

test("math that lost its backslashes is reported", () => {
  const r = checkMutated((d) => edit(d, PAGE, append("<p>(operatorname{Li}(x)) and (sum_{n} 1/n)</p>")));
  assert.ok(hasError(r, PAGE, 'LaTeX command "operatorname" without its backslash'), r.errors.join("\n"));
  assert.ok(hasError(r, PAGE, 'LaTeX command "sum_" without its backslash'), r.errors.join("\n"));
});

test("a tab character in page text is reported", () => {
  const r = checkMutated((d) => edit(d, PAGE, append("<p>(x \tto 1)</p>")));
  assert.ok(hasError(r, PAGE, "tab character"), r.errors.join("\n"));
});

test("a pager link out of reading order is reported", () => {
  const r = checkMutated((d) => edit(d, "zeta.html", (h) => h.replace('class="next" href="complex.html"', 'class="next" href="zeros.html"')));
  assert.ok(hasError(r, "zeta.html", 'pager "next" is zeros.html, expected complex.html'), r.errors.join("\n"));
});

test("a glossary term that no other page links to is reported", () => {
  const r = checkMutated((d) =>
    edit(d, "resources.html", (h) => h.replace('<dl class="glossary">', '<dl class="glossary">\n<dt id="unused-term">Unused</dt><dd>x</dd>')),
  );
  assert.ok(hasError(r, "resources.html", 'glossary term "unused-term" is not linked'), r.errors.join("\n"));
});

test("a link to a glossary term that doesn't exist is reported", () => {
  const r = checkMutated((d) => edit(d, PAGE, append('<a href="resources.html#no-such-term">x</a>')));
  assert.ok(hasError(r, PAGE, "unknown glossary term: resources.html#no-such-term"), r.errors.join("\n"));
});

test("terms in the formal-definitions list (no ids) aren't treated as glossary anchors", async () => {
  const { glossaryTerms } = await import("../tools/check-site.mjs");
  const html = '<dl class="glossary"><dt id="a">A</dt><dt id="b">B</dt></dl><details><dl class="glossary"><dt>Formal</dt></dl></details>';
  assert.deepEqual(glossaryTerms(html), ["a", "b"]);
});

test("correct LaTeX and ordinary prose are not flagged", () => {
  const ok = String.raw`<p>\(\operatorname{Li}(x) = \int_2^x \frac{dt}{\ln t} \to \infty\), an approximation; infinitely many.</p>`;
  const r = checkMutated((d) => edit(d, PAGE, append(ok)));
  assert.deepEqual(r.errors.filter((e) => e.includes("backslash") || e.includes("tab")), []);
});
