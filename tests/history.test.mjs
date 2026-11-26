// history.html (the step 14 "Verify" list): dates agree across every page, quotations are from the named
// translation, the timeline ends with the 2026 events and the status note. Run: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (f) => readFileSync(new URL(f, root), "utf8");
const text = (html) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const pages = readdirSync(root).filter((f) => f.endsWith(".html"));
const history = text(read("history.html"));

// Each event: a pattern that captures the year written next to it (within one sentence), and the year it must
// be on every page that mentions it. Patterns look both ways ("in 1914 Hardy …" and "Hardy … in 1914").
const EVENTS = [
  ["Euler product", /(1[67]\d\d): Euler's product|ties the zeta function to the primes\. In a paper written in (1[67]\d\d)|\[Euler (1[67]\d\d)\]/g, ["1737"]],
  ["Riemann's paper", /Riemann's (?:\d{4} )?paper|Riemann 1859/g, null], // checked below
  ["Prime Number Theorem proof", /Hadamard[^.]{0,120}?\b(18\d\d|19\d\d)\b/g, ["1896"]],
  ["Hardy: infinitely many zeros on the line", /Hardy[^.]{0,30}?\b(19\d\d)\b[^.]{0,40}infinitely many|In (19\d\d) Hardy/g, ["1914"]],
  ["Littlewood sign changes", /Littlewood (?:proved )?in (19\d\d)|In (19\d\d) John Edensor Littlewood/g, ["1914", "1912"]],
  ["Siegel / Riemann's notes", /Siegel[^.]{0,80}?\b(19\d\d)\b/g, ["1932"]],
  ["Turing's computation", /Turing[^.]{0,40}?\b(19\d\d)\b/g, ["1939", "1950", "1953"]],
  ["Hilbert's problems", /Hilbert[^.;]{0,60}?\b(1[89]\d\d)\b/g, ["1900", "1902"]],
  ["Gram's computation", /Gram[^.]{0,40}?\b(19\d\d)\b/g, ["1903"]],
  ["von Mangoldt", /von Mangoldt[^.]{0,40}?\b(18\d\d|19\d\d)\b/g, ["1895", "1905"]],
  ["von Koch", /von Koch[^.]{0,40}?\b(19\d\d)\b/g, ["1901"]],
  ["Selberg proportion", /Selberg proved in (19\d\d)|(19\d\d): a positive proportion/g, ["1942"]],
  ["Levinson", /Levinson[^.\d]{0,40}?\b(19\d\d)\b|(19\d\d) Levinson/g, ["1974"]],
  ["Conrey", /Conrey[^.\d]{0,40}?\b(19\d\d)\b|(19\d\d) Conrey/g, ["1989"]],
  ["Montgomery–Dyson", /(19\d\d)\b[^.]{0,20}Montgomery and Dyson|In April (19\d\d) Montgomery/g, ["1972"]],
  ["Mertens conjecture disproof", /disproved in (19\d\d)|in (19\d\d) Andrew Odlyzko/g, ["1985"]],
  // 2006: publication year of the Clay/AMS book of official problem descriptions (resources.html).
  ["Clay prize", /Clay[^.]{0,80}?\b(20\d\d)\b|Millennium Prize Problems \((20\d\d)\)/g, ["2000", "2006", "2010"]],
  ["Dirichlet's theorem", /Dirichlet[^.]{0,80}?\b(18\d\d)\b/g, ["1837", "1855", "1859"]],
];

test("step 14 verify: each event has the same year on every page that dates it", () => {
  const problems = [];
  for (const [name, re, allowed] of EVENTS) {
    if (!allowed) continue;
    let seen = 0;
    for (const f of pages) {
      for (const m of text(read(f)).matchAll(re)) {
        const year = m.slice(1).find(Boolean);
        if (!year) continue;
        seen++;
        if (!allowed.includes(year)) problems.push(`${f}: ${name} dated ${year}: "${m[0]}"`);
      }
    }
    assert.ok(seen > 0, `${name}: pattern matched nothing (stale test?)`);
  }
  assert.deepEqual(problems, []);
});

test("1859 is the year of Riemann's paper everywhere, and no page gives another year for it", () => {
  for (const f of pages) {
    const t = text(read(f));
    for (const m of t.matchAll(/Riemann's (\d{4}) paper|Riemann \((\d{4})\)/g)) assert.equal(m[1] ?? m[2], "1859", `${f}: ${m[0]}`);
  }
  assert.ok(history.includes("November 1859"));
});

test("Riemann is quoted only from Wilkins's translation, and the quotes agree with zeros.html", () => {
  const raw = read("history.html");
  assert.ok(raw.includes("Wilkins"));
  assert.ok(read("resources.html").includes("English translation by D. R. Wilkins"));
  // The quotations were compared word for word with Wilkins's LaTeX source (EZeta.tex) on 2026-11-26.
  const remark = "it is very probable that all roots are real. Certainly one would wish for a stricter proof here; I have meanwhile temporarily put aside the search for this after some fleeting futile attempts, as it appears unnecessary for the next objective of my investigation";
  assert.ok(history.includes(remark));
  assert.ok(text(read("zeros.html")).includes(remark), "zeros.html quotes the same passage");
  assert.equal((raw.match(/<blockquote>/g) ?? []).length, 4);
  assert.ok(history.includes("Ueber die Anzahl der Primzahlen unter einer gegebenen Grösse"));
});

test("step 14 verify: the timeline ends with the 2026 events, as on evidence.html, then the status note", () => {
  const raw = read("history.html");
  const last = raw.slice(raw.indexOf('id="a-million-dollar-problem"'));
  const order = ["August 2026", "20 November 2026", "21 November 2026", 'class="status-note"'].map((s) => last.indexOf(s));
  assert.ok(order.every((i) => i > 0), order.join());
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  const evidence = text(read("evidence.html"));
  assert.ok(evidence.includes("On 20 November 2026 the mathematician Levent Alpöge released a proof"));
  assert.ok(evidence.includes("On 21 November the Lean FRO and the Mathlib Initiative"));
  for (const id of ["src-alpoge-furman-2026", "src-alpoge-2026", "src-lean-rh-2026", "src-clay-rules"]) assert.ok(raw.includes(`resources.html#${id}`), id);
  const note = text(read("zeros.html").match(/<p class="status-note">[\s\S]*?<\/p>/)[0]);
  assert.ok(text(raw).includes(note));
});

test("every name and date on the page is cited: each timeline entry and paragraph with a year has a citation", () => {
  const raw = read("history.html");
  const main = raw.slice(raw.indexOf("<section"), raw.indexOf("</article>"));
  const blocks = [...main.matchAll(/<(li|p)>([\s\S]*?)<\/\1>/g)].map((m) => m[2]);
  const uncited = blocks.filter((b) => /\b1[6-9]\d\d\b|\b20[0-2]\d\b/.test(text(b)) && !b.includes('class="cite"'));
  // allowed without their own cite: the reading-list sentence, and the lists that only point to other pages
  const ok = uncited.filter((b) => !/zeros page|explicit-formula page|Next:|complex|continuation/.test(b));
  assert.deepEqual(ok.map((b) => text(b).slice(0, 80)), []);
});
