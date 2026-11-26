// index.html (the step 15 "Verify" list): one roadmap card per page in reading order, each card's question
// equal to that page's lede; the status note word for word; the accuracy checks for the hero.
// Run: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const squash = (s) => s.replace(/\s+/g, " ").trim();
const html = read("index.html");
const page = squash(html);

const roadmap = html.match(/<ol class="roadmap">([\s\S]*?)<\/ol>/)[1];
const cards = [...roadmap.matchAll(/<li><a href="([\w-]+\.html)">[\s\S]*?<span class="roadmap-title">([^<]+)<\/span><\/a>\s*<p class="roadmap-question">([\s\S]*?)<\/p>/g)]
  .map(([, href, title, question]) => ({ href, title, question: squash(question) }));

test("step 15 verify: one roadmap card per page, in the site nav's reading order", () => {
  const nav = [...html.match(/<ol class="site-nav">([\s\S]*?)<\/ol>/)[1].matchAll(/href="([\w-]+\.html)"/g)].map((m) => m[1]);
  assert.deepEqual(cards.map((c) => c.href), nav.filter((f) => f !== "index.html"));
});

test("step 15 verify: each card's title and question match the page's h1 and lede", () => {
  cards.forEach((c, i) => {
    const target = read(c.href);
    assert.equal(c.title, target.match(/<h1>([^<]+)<\/h1>/)[1], c.href);
    assert.equal(c.question, squash(target.match(/<p class="lede">([\s\S]*?)<\/p>/)[1]), c.href);
    assert.ok(target.includes(`<p class="eyebrow">Part ${i + 1} of ${cards.length}</p>`), c.href);
    assert.ok(roadmap.includes(`<span class="roadmap-part">Part ${i + 1}</span>`), c.href);
  });
});

test("the page carries the status note word for word, and every source it cites exists", () => {
  const note = squash(read("zeros.html").match(/<p class="status-note">[\s\S]*?<\/p>/)[0]);
  assert.ok(page.includes(note));
  const resources = read("resources.html");
  for (const [, id] of page.matchAll(/resources\.html#([\w-]+)/g)) assert.ok(resources.includes(`id="${id}"`), id);
});

test("accuracy: 'interesting zeros' glossed as non-trivial, trivial zeros said to be off the line; Clay prize 2000, US$1 million", () => {
  assert.ok(page.includes("All the interesting zeros of the zeta function lie on a single straight line."));
  assert.ok(page.includes("<a href=\"resources.html#non-trivial-zero\">non-trivial zero</a>"));
  assert.match(page, /trivial zeros<\/a>, at \\\(-2, -4, -6, \\ldots\\\), are completely understood, and they are <em>not<\/em> on the line/);
  assert.match(page, /in 2000 the Clay Mathematics Institute[\s\S]{0,250}?US\$1 million/);
  assert.ok(page.includes("Every non-trivial zero \\(\\rho\\)"));
});
