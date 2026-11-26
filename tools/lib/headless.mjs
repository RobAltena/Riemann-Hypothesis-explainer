// Headless Chrome/Edge over the DevTools protocol (Node's built-in WebSocket, zero dependencies).
// Shared by tools/browser-check.mjs and tools/screenshot.mjs. Dev-only.

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function findBrowser() {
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

export async function launchBrowser() {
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
export async function openTab(cdp, url, { width = 1280, dark = false } = {}) {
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
  /** PNG (as a Buffer) of the element matching `selector`, or of the full page. */
  const screenshot = async (selector) => {
    // Make the viewport as tall as the page first, so nothing scrolls during capture. (With
    // captureBeyondViewport the browser drops the scrollbar mid-capture; the layout re-centres and
    // re-wraps by several pixels after we've measured, clipping the edges of the element.)
    const fullHeight = await evaluate("document.documentElement.scrollHeight");
    await s("Emulation.setDeviceMetricsOverride", { width, height: Math.max(900, Math.ceil(fullHeight)), deviceScaleFactor: 1, mobile: width < 500 });
    await sleep(300);
    const rect = await evaluate(selector
      ? `(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`
      : "({ x: 0, y: 0, width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight })");
    const { data } = await s("Page.captureScreenshot", { format: "png", clip: { ...rect, scale: 1 } });
    await s("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 500 });
    return Buffer.from(data, "base64");
  };
  const close = async () => {
    cdp.handlers.delete(handler);
    await cdp.send("Target.closeTarget", { targetId });
  };
  return { evaluate, waitFor, screenshot, problems, close };
}

