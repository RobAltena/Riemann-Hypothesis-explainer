// Tests for tools/serve.mjs. Run: node --test tests/
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createSiteServer } from "../tools/serve.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
let server, base, sandbox, sandboxServer, sandboxBase;

const listen = (srv) => new Promise((r) => srv.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${srv.address().port}`)));

before(async () => {
  server = createSiteServer(ROOT);
  base = await listen(server);
  // A site folder with a secret file next to it, to test that the server can't be escaped.
  sandbox = mkdtempSync(join(tmpdir(), "rh-serve-"));
  mkdirSync(join(sandbox, "site"));
  writeFileSync(join(sandbox, "site", "index.html"), "<!doctype html><title>t</title>");
  writeFileSync(join(sandbox, "secret.txt"), "secret");
  sandboxServer = createSiteServer(join(sandbox, "site"));
  sandboxBase = await listen(sandboxServer);
});

after(() => {
  server.close();
  sandboxServer.close();
  rmSync(sandbox, { recursive: true, force: true });
});

test("serves pages as HTML", async () => {
  const r = await fetch(`${base}/primes.html`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type"), /^text\/html/);
  assert.match(await r.text(), /<title>The Primes/);
});

test("serves the folder root as index.html", async () => {
  const r = await fetch(`${base}/`);
  assert.equal(r.status, 200);
  assert.match(await r.text(), /<title>The Riemann Hypothesis/);
});

test("serves JavaScript with a JS MIME type (required for ES modules)", async () => {
  const r = await fetch(`${base}/js/site.js`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type"), /^text\/javascript/);
});

test("serves the harness and OUTLINE.md (the harness reads the registry from it)", async () => {
  assert.equal((await fetch(`${base}/visualizations/test.html`)).status, 200);
  assert.equal((await fetch(`${base}/OUTLINE.md`)).status, 200);
});

test("returns 404 for missing files", async () => {
  assert.equal((await fetch(`${base}/no-such-page.html`)).status, 404);
});

test("cannot read files outside the site root", async () => {
  for (const path of ["/%5c..%5csecret.txt", "/..%5csecret.txt", "/%2e%2e/secret.txt", "/..%2fsecret.txt"]) {
    const r = await fetch(`${sandboxBase}${path}`);
    assert.notEqual(r.status, 200, `${path} returned 200`);
    assert.doesNotMatch(await r.text(), /^secret$/, path);
  }
});

test("rejects non-GET methods", async () => {
  assert.equal((await fetch(`${base}/index.html`, { method: "POST" })).status, 405);
});
