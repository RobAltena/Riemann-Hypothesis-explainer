#!/usr/bin/env node
// Headless-browser checks (dev-only, zero dependencies). The deployed site does not use this.
// Drives a locally installed Chrome or Edge over the DevTools protocol, using Node's built-in WebSocket.
//
// Usage: node tools/browser-check.mjs [page.html ...]     (default: every top-level page)
//   env CHROME_PATH=...  to point at a specific Chrome/Edge binary
//
// For each page, at 375px and 1280px wide:
//   - no console errors, uncaught exceptions or failed resource loads
//   - KaTeX loaded, and no KaTeX error output on the page
//   - no horizontal scroll
//   - light and dark colour schemes both apply
//   - every <details class="go-deeper"> opens and has content
// The visualization harness:
//   - self-test (tests/fixtures/selftest-viz.js): mount, clean destroy, remount, and that
//     deliberate leaks, throws and bad input are reported rather than crashing
//   - every visualization in the registry that has been built: mounts with no errors at 375px
//     and 900px, destroy() cleans up, remount works

import { existsSync, readdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createSiteServer } from "./serve.mjs";
import { readRegistry } from "./check-site.mjs";
import { EXPECTATIONS } from "../tests/browser-expectations.mjs";
import { launchBrowser, openTab, sleep } from "./lib/headless.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// ---------------------------------------------------------------- checks
const results = [];
const record = (name, ok, detail = "") => results.push({ name, ok, detail });

const luminance = `(() => {
  const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\\d+/g).map(Number);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
})()`;

async function checkPage(cdp, base, page) {
  for (const width of [375, 1280]) {
    const tab = await openTab(cdp, `${base}/${page}`, { width });
    const label = `${page} @${width}px`;
    await tab.waitFor("document.readyState === 'complete'");
    const katexReady = await tab.waitFor("typeof window.katex === 'object' && typeof window.renderMathInElement === 'function'");
    const probe = await tab.evaluate(`(() => {
      const el = document.createElement("span");
      el.textContent = "\\\\(\\\\zeta(s)\\\\)";
      document.body.append(el);
      window.renderMathInElement?.(el);
      const ok = !!el.querySelector(".katex") && !el.querySelector(".katex-error");
      el.remove();
      return ok;
    })()`).catch(() => false);
    const katexErrors = await tab.evaluate("document.querySelectorAll('.katex-error').length");
    const rawMath = await tab.evaluate(RAW_MATH);
    const overflow = await tab.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth");
    const details = await tab.evaluate(`[...document.querySelectorAll("details.go-deeper")].map((d) => {
      d.open = true;
      const ok = d.open && d.querySelector("summary") && d.scrollHeight > d.querySelector("summary").offsetHeight;
      d.open = false;
      return !!ok;
    })`);
    // Overflow again with every go-deeper open: closed <details> content isn't laid out, so long
    // formulas inside one would otherwise never be measured.
    const overflowOpen = await tab.evaluate(`(() => {
      const ds = [...document.querySelectorAll("details.go-deeper")];
      ds.forEach((d) => (d.open = true));
      const o = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      const wide = [...document.querySelectorAll("details.go-deeper *")]
        .filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1 && !el.closest(".table-scroll, .katex-display"))
        .slice(0, 3).map((el) => (el.textContent || el.tagName).trim().slice(0, 60));
      ds.forEach((d) => (d.open = false));
      return { o, wide };
    })()`);
    await sleep(200);

    record(`${label}: no console errors / failed loads`, tab.problems.length === 0, tab.problems.join("; "));
    record(`${label}: KaTeX loaded and renders`, katexReady && probe, katexReady ? "test render failed" : "KaTeX scripts not available");
    record(`${label}: no KaTeX errors in page`, katexErrors === 0, `${katexErrors} .katex-error element(s)`);
    record(`${label}: all page math rendered (no raw \\( \\[ left)`, rawMath.length === 0, `unrendered: ${rawMath.join(" | ")}`);
    record(`${label}: no horizontal scroll`, overflow <= 0, `page is ${overflow}px wider than the viewport`);
    record(`${label}: no horizontal scroll with every go-deeper open`, overflowOpen.o <= 0,
      `page is ${overflowOpen.o}px wider than the viewport; wide: ${overflowOpen.wide.join(" | ")}`);
    if (width === 1280) {
      record(`${page}: every go-deeper opens (${details.length})`, details.every(Boolean), `${details.filter((d) => !d).length} failed`);
    }
    await tab.close();
  }
  const light = await openTab(cdp, `${base}/${page}`, { dark: false });
  const lightLum = await light.evaluate(luminance);
  await light.close();
  const dark = await openTab(cdp, `${base}/${page}`, { dark: true });
  const darkLum = await dark.evaluate(luminance);
  await dark.close();
  record(`${page}: light and dark themes apply`, lightLum > 0.6 && darkLum < 0.4,
    `background luminance light=${lightLum.toFixed(2)} dark=${darkLum.toFixed(2)}`);

  // Opened straight from disk (file://): ES modules can't load there, but math must still render
  // and every interactive figure must say why it's missing. (Console errors are expected here.)
  const disk = await openTab(cdp, pathToFileURL(join(ROOT, page)).href);
  await disk.waitFor("document.readyState === 'complete'");
  await sleep(300);
  const diskRaw = await disk.evaluate(RAW_MATH);
  const figs = await disk.evaluate(`(() => {
    const built = [...document.querySelectorAll("figure.viz[data-viz]")].filter((f) => !f.querySelector(".viz-placeholder"));
    return { built: built.length, noted: built.filter((f) => f.querySelector(".viz-file-note")).length };
  })()`);
  await disk.close();
  record(`${page} from file://: math renders`, diskRaw.length === 0, `unrendered: ${diskRaw.join(" | ")}`);
  record(`${page} from file://: interactive figures explain why they can't run (${figs.built})`, figs.noted === figs.built,
    `${figs.built - figs.noted} figure(s) without a note`);
}

// Text in <main> that still contains math delimiters, i.e. math KaTeX didn't render.
const RAW_MATH = `(() => {
  const t = document.querySelector("main")?.innerText ?? "";
  return t.match(/.{0,25}\\\\[([].{0,25}/g) ?? [];
})()`;

const harnessStatus = "document.querySelector('#status').textContent";
const harnessLog = "document.querySelector('#log').textContent";
const click = (id) => `document.querySelector('${id}').click(), true`;

/** Mount → destroy → remount in the harness; returns problems found. */
async function exerciseViz(tab) {
  const problems = [];
  if (!(await tab.waitFor(`${harnessStatus}.startsWith('Mounted')`))) {
    problems.push(`did not mount: ${await tab.evaluate(harnessStatus)}`);
    return problems;
  }
  await sleep(500); // let it render/animate a little
  await tab.evaluate(click("#destroy"));
  if (!(await tab.waitFor(`/^Destroyed .* (cleanly|but)/.test(${harnessStatus})`))) problems.push("destroy did not finish");
  if (!(await tab.evaluate(`${harnessLog}.includes('destroy() cleaned up')`))) problems.push(`unclean destroy: ${await tab.evaluate(harnessLog)}`);
  await tab.evaluate(click("#remount"));
  if (!(await tab.waitFor(`${harnessStatus}.startsWith('Mounted')`))) problems.push("remount failed");
  const errs = await tab.evaluate("[...document.querySelectorAll('#log .err')].map((li) => li.textContent)");
  problems.push(...errs.filter((e) => !problems.some((p) => p.includes(e))));
  return problems;
}

async function checkHarness(cdp, base) {
  const h = `${base}/visualizations/test.html`;
  const expectStatus = async (query, expected, name) => {
    const tab = await openTab(cdp, `${h}${query}`);
    const ok = await tab.waitFor(`${harnessStatus}.includes(${JSON.stringify(expected)})`);
    record(`harness: ${name}`, ok, `status was "${await tab.evaluate(harnessStatus)}"`);
    await tab.close();
  };

  await expectStatus("", "Choose a visualization", "no ?viz= shows a prompt");
  await expectStatus("?viz=no-such-viz", "Unknown visualization", "unknown id is reported");
  await expectStatus("?viz=Bad_ID!", "not a valid visualization id", "invalid id is reported");
  await expectStatus("?viz=_selftest&opts=%7Bnope", "valid JSON", "bad options JSON is reported");
  await expectStatus(`?viz=_selftest&opts=${encodeURIComponent('{"throw":true}')}`, "mount() threw", "a throwing mount() is reported");

  const registry = readRegistry(ROOT) ?? new Set();
  const unbuilt = [...registry].find((id) => !existsSync(join(ROOT, "visualizations", `${id}.js`)));
  if (unbuilt) await expectStatus(`?viz=${unbuilt}`, "hasn't been built yet", `registered but unbuilt id (${unbuilt}) is reported`);

  // KaTeX in the harness itself
  {
    const tab = await openTab(cdp, h);
    const ok = await tab.waitFor("document.querySelector('main .katex') && !document.querySelector('.katex-error')");
    record("harness: KaTeX renders \\(\\zeta(s)\\)", ok);
    record("harness: no console errors / failed loads", tab.problems.length === 0, tab.problems.join("; "));
    await tab.close();
  }

  // self-test fixture: clean lifecycle
  {
    const tab = await openTab(cdp, `${h}?viz=_selftest`, { width: 375 });
    const problems = await exerciseViz(tab);
    record("harness: self-test mounts, destroys cleanly, remounts", problems.length === 0, problems.join("; "));
    await tab.close();
  }

  // self-test fixture with deliberate leaks: every leak must be flagged
  {
    const tab = await openTab(cdp, `${h}?viz=_selftest&opts=${encodeURIComponent('{"leak":true}')}`);
    await tab.waitFor(`${harnessStatus}.startsWith('Mounted')`);
    await tab.evaluate(click("#destroy"));
    await tab.waitFor(`/^Destroyed/.test(${harnessStatus}) && !${harnessStatus}.includes('checking')`);
    const log = await tab.evaluate(harnessLog);
    const expected = ["left 1 node", "event listener", "ResizeObserver", "animation loop is still running"];
    const missing = expected.filter((e) => !log.includes(e));
    record("harness: leak detection flags DOM, listener, observer and rAF leaks", missing.length === 0, `not flagged: ${missing.join(", ")}`);
    await tab.close();
  }

  // every built visualization in the registry
  const built = [...registry].filter((id) => existsSync(join(ROOT, "visualizations", `${id}.js`)));
  for (const id of built) {
    for (const width of [375, 900]) {
      const tab = await openTab(cdp, `${h}?viz=${id}`, { width });
      const problems = [...(await exerciseViz(tab)), ...tab.problems];
      const overflow = await tab.evaluate("document.querySelector('#host').scrollWidth - document.querySelector('#host').clientWidth");
      if (overflow > 0) problems.push(`viz is ${overflow}px wider than its container`);
      record(`viz ${id} @${width}px: mounts, cleans up, remounts, fits`, problems.length === 0, problems.join("; "));
      // Behaviour expectations (tests/browser-expectations.mjs), once per viz at the narrow width.
      if (width === 375) {
        for (const { name, expression } of EXPECTATIONS[id] ?? []) {
          const before = tab.problems.length;
          let result;
          try { result = await tab.evaluate(expression); } catch (e) { result = `threw: ${e.message}`; }
          const newProblems = tab.problems.slice(before);
          record(`viz ${id}: ${name}`, result === true && newProblems.length === 0,
            [result === true ? "" : String(result), ...newProblems].filter(Boolean).join("; "));
        }
        if (!EXPECTATIONS[id]) record(`viz ${id}: has behaviour checks in tests/browser-expectations.mjs`, false, "none defined");
      }
      await tab.close();
    }
  }
  if (!built.length) console.log("(no visualizations built yet; only the harness self-test ran)");
}

// ---------------------------------------------------------------- main
const args = process.argv.slice(2);
const pages = args.length ? args : readdirSync(ROOT).filter((f) => f.endsWith(".html")).sort();

const server = createSiteServer(ROOT);
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await launchBrowser();
console.log(`Browser: ${browser.exe}\nServing: ${base}\n`);

try {
  for (const page of pages) await checkPage(browser.cdp, base, page);
  if (!args.length) await checkHarness(browser.cdp, base);
} finally {
  await browser.close();
  server.close();
}

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? "✓" : "✗"} ${r.name}${r.ok || !r.detail ? "" : `\n    ${r.detail}`}`);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
process.exit(failed.length ? 1 : 0);
