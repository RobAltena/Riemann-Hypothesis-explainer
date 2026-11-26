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

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createSiteServer } from "./serve.mjs";
import { readRegistry } from "./check-site.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- browser
function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/microsoft-edge",
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p));
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.seq = 0;
    this.pending = new Map();
    this.handlers = new Set();
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
      } else {
        for (const h of this.handlers) h(msg);
      }
    });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.seq;
    this.ws.send(JSON.stringify({ id, method, params, sessionId }));
    return new Promise((res, rej) => this.pending.set(id, { res, rej }));
  }
}

async function launchBrowser() {
  const exe = findBrowser();
  if (!exe) throw new Error("No Chrome or Edge found. Set CHROME_PATH to a Chromium-based browser.");
  const profile = mkdtempSync(join(tmpdir(), "rh-browser-"));
  const proc = spawn(exe, [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
    "--no-first-run", "--no-default-browser-check", "--disable-extensions", "about:blank",
  ], { stdio: "ignore" });
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  if (!existsSync(portFile)) throw new Error(`Browser didn't start: ${exe}`);
  const [port, path] = readFileSync(portFile, "utf8").trim().split("\n");
  const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error("DevTools connection failed")); });
  const close = async () => {
    ws.close();
    proc.kill();
    await sleep(300);
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* profile still locked; temp dir */ }
  };
  return { cdp: new CDP(ws), exe, close };
}

/** Open a fresh tab, collect its errors, and expose evaluate/waitFor helpers. */
async function openTab(cdp, url, { width = 1280, dark = false } = {}) {
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  const s = (method, params) => cdp.send(method, params, sessionId);
  const problems = [];
  let loaded = false;
  const handler = (m) => {
    if (m.sessionId !== sessionId) return;
    if (m.method === "Runtime.exceptionThrown") {
      problems.push(`uncaught: ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`);
    } else if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
      problems.push(`console.error: ${m.params.args.map((a) => a.value ?? a.description).join(" ")}`);
    } else if (m.method === "Log.entryAdded" && m.params.entry.level === "error" && !/favicon\.ico/.test(m.params.entry.url ?? "")) {
      problems.push(`${m.params.entry.source}: ${m.params.entry.text} ${m.params.entry.url ?? ""}`.trim());
    } else if (m.method === "Page.loadEventFired") {
      loaded = true;
    }
  };
  cdp.handlers.add(handler);
  await Promise.all([s("Runtime.enable"), s("Log.enable"), s("Page.enable")]);
  await s("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 500 });
  await s("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: dark ? "dark" : "light" }] });
  await s("Page.navigate", { url });
  for (let i = 0; i < 150 && !loaded; i++) await sleep(100);
  if (!loaded) problems.push("page did not finish loading within 15 s");

  const evaluate = async (expression) => {
    const r = await s("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const waitFor = async (expression, timeout = 5000) => {
    for (let t = 0; t < timeout; t += 100) {
      if (await evaluate(expression).catch(() => false)) return true;
      await sleep(100);
    }
    return false;
  };
  const close = async () => {
    cdp.handlers.delete(handler);
    await cdp.send("Target.closeTarget", { targetId });
  };
  return { evaluate, waitFor, problems, close };
}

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
    const overflow = await tab.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth");
    const details = await tab.evaluate(`[...document.querySelectorAll("details.go-deeper")].map((d) => {
      d.open = true;
      const ok = d.open && d.querySelector("summary") && d.scrollHeight > d.querySelector("summary").offsetHeight;
      d.open = false;
      return !!ok;
    })`);
    await sleep(200);

    record(`${label}: no console errors / failed loads`, tab.problems.length === 0, tab.problems.join("; "));
    record(`${label}: KaTeX loaded and renders`, katexReady && probe, katexReady ? "test render failed" : "KaTeX scripts not available");
    record(`${label}: no KaTeX errors in page`, katexErrors === 0, `${katexErrors} .katex-error element(s)`);
    record(`${label}: no horizontal scroll`, overflow <= 0, `page is ${overflow}px wider than the viewport`);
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
}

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
