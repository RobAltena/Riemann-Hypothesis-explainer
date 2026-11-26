// Tests for tools/check-site.mjs: the real site passes, and each kind of breakage is caught.
// Run: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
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

test("removing the brief while placeholders remain is reported", () => {
  const r = checkMutated((d) => edit(d, "primes.html", (h) => h.replace(/<aside class="page-brief">[\s\S]*?<\/aside>/, "")));
  assert.ok(hasError(r, "primes.html", 'class="todo"'), r.errors.join("\n"));
  assert.ok(hasError(r, "primes.html", "viz-placeholder"), r.errors.join("\n"));
  assert.equal(r.pages.find((p) => p.file === "primes.html").finished, true);
});

test("a finished page whose visualization file is missing is reported", () => {
  const r = checkMutated((d) => edit(d, "primes.html", finishPage));
  assert.ok(hasError(r, "primes.html", "visualizations/sieve.js doesn't exist"), r.errors.join("\n"));
});

test("a finished page whose visualization doesn't export mount() is reported", () => {
  const r = checkMutated((d) => {
    edit(d, "primes.html", finishPage);
    writeFileSync(join(d, "visualizations/sieve.js"), "export function draw() {}\n");
    writeFileSync(join(d, "visualizations/prime-staircase.js"), "export function mount() { return { destroy() {} }; }\n");
  });
  assert.ok(hasError(r, "visualizations/sieve.js does not export mount()"), r.errors.join("\n"));
});

test("a correctly finished page passes and counts as finished", () => {
  const r = checkMutated((d) => {
    edit(d, "primes.html", finishPage);
    for (const id of ["sieve", "prime-staircase"]) {
      writeFileSync(join(d, `visualizations/${id}.js`), "export function mount() { return { destroy() {} }; }\n");
    }
  });
  assert.deepEqual(r.errors, []);
  assert.equal(r.pages.filter((p) => p.finished).map((p) => p.file).join(), "primes.html");
});
