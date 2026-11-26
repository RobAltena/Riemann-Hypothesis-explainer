#!/usr/bin/env node
// Screenshot a page (or one element) in headless Chrome/Edge, for looking at layout without a
// connected browser. Dev-only, zero dependencies.
//
// Usage: node tools/screenshot.mjs <page.html[?query]> <out.png> [--width 375] [--dark] [--selector "css"] [--wait ms] [--open]
//   --open opens every go-deeper section before the capture.
//   e.g. node tools/screenshot.mjs primes.html shot.png --width 375 --selector 'figure[data-viz="sieve"]'

import { writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createSiteServer } from "./serve.mjs";
import { launchBrowser, openTab, sleep } from "./lib/headless.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? fallback : args[i + 1];
};
const BOOLEAN_FLAGS = ["--dark", "--open"];
const [page, out] = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--") && !BOOLEAN_FLAGS.includes(args[i - 1])));
if (!page || !out) {
  console.error("Usage: node tools/screenshot.mjs <page.html> <out.png> [--width 375] [--dark] [--selector css] [--wait ms] [--open]");
  process.exit(2);
}

const server = createSiteServer(ROOT);
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await launchBrowser();
try {
  const tab = await openTab(browser.cdp, `http://127.0.0.1:${server.address().port}/${page}`, {
    width: Number(flag("width", 1280)),
    dark: args.includes("--dark"),
  });
  await sleep(Number(flag("wait", 800)));
  if (args.includes("--open")) {
    await tab.evaluate(`document.querySelectorAll("details.go-deeper").forEach((d) => (d.open = true))`);
    await sleep(200);
  }
  writeFileSync(out, await tab.screenshot(flag("selector")));
  if (tab.problems.length) console.warn("Page reported problems:\n  " + tab.problems.join("\n  "));
  console.log(`Wrote ${out}`);
  await tab.close();
} finally {
  await browser.close();
  server.close();
}
