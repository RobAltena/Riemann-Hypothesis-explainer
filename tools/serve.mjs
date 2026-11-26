#!/usr/bin/env node
// Dev-only static file server (zero dependencies). The deployed site does not use this.
// ES modules don't load from file://, so preview pages through this instead.
//
// Usage: node tools/serve.mjs [port]      (default 8000, or $PORT)

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, resolve, extname, sep, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

export function createSiteServer(root = ROOT) {
  const base = resolve(root);
  return createServer(async (req, res) => {
    const send = (code, body) => {
      res.writeHead(code, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
      res.end(body);
    };
    if (req.method !== "GET" && req.method !== "HEAD") return send(405, "Method not allowed");

    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    } catch {
      return send(400, "Bad request");
    }
    let file = resolve(base, "." + pathname);
    // Refuse anything that escapes the site root (e.g. encoded backslashes on Windows).
    if (file !== base && !file.startsWith(base + sep)) return send(403, "Forbidden");

    try {
      let info = await stat(file);
      if (info.isDirectory()) {
        file = join(file, "index.html");
        info = await stat(file);
      }
      const body = await readFile(file);
      res.writeHead(200, {
        "Content-Type": TYPES[extname(file).toLowerCase()] ?? "application/octet-stream",
        "Content-Length": body.length,
        "Cache-Control": "no-store",
      });
      res.end(req.method === "HEAD" ? undefined : body);
    } catch {
      send(404, `Not found: ${pathname}`);
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number(process.argv[2] ?? process.env.PORT ?? 8000);
  const server = createSiteServer();
  server.on("error", (e) => {
    console.error(e.code === "EADDRINUSE" ? `Port ${port} is in use; try: node tools/serve.mjs ${port + 1}` : e.message);
    process.exit(1);
  });
  server.listen(port, () => {
    console.log(`Serving ${ROOT}`);
    console.log(`  site:    http://localhost:${port}/`);
    console.log(`  harness: http://localhost:${port}/visualizations/test.html`);
  });
}
