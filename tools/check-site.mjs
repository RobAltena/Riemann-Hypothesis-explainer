#!/usr/bin/env node
// Static site checker (dev-only, zero dependencies). The deployed site does not use this.
//
// Usage: node tools/check-site.mjs [root]      exits 1 if any check fails
//
// A top-level page that still contains <aside class="page-brief"> is "pending" (a skeleton).
// A page without it is "finished" and must have no placeholders left. See OUTLINE.md, step 1.

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve, dirname, relative, basename, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** External scripts/stylesheets/media must match one of these. Add entries deliberately. */
export const ALLOWED_EXTERNAL = [
  /^https:\/\/cdn\.jsdelivr\.net\/npm\/katex@\d+\.\d+\.\d+\/dist\//,
];
// katex-init.js is a classic script so math renders even from file:// (see that file).
const REQUIRED_ASSETS = ["css/style.css", "js/katex-init.js", "js/site.js"];
const KATEX_FILES = ["katex.min.css", "katex.min.js", "contrib/auto-render.min.js"];
const MOUNT_EXPORT = /export\s+(async\s+)?function\s+mount\b|export\s+(const|let|var)\s+mount\b|export\s*\{[^}]*\bmount\b[^}]*\}/;

// LaTeX command names that never occur in ordinary prose; seen without a leading backslash they mean
// the backslash was lost.
const LATEX_WITHOUT_BACKSLASH = /(^|[^\\A-Za-z])(operatorname|tfrac|dfrac|frac(?=\{)|sqrt(?=\{)|sum_|prod_|int_|mathrm|mathbb|cdots|ldots|infty|varepsilon)/g;

const stripComments = (html) => html.replace(/<!--[\s\S]*?-->/g, "");

function parseAttrs(tagText) {
  const out = {};
  for (const m of tagText.matchAll(/([\w:-]+)\s*=\s*(["'])([\s\S]*?)\2/g)) out[m[1].toLowerCase()] = m[3];
  return out;
}

function refTags(html) {
  return [...html.matchAll(/<(a|link|script|img|source|iframe)\b[^>]*>/gi)].map((m) => ({
    tag: m[1].toLowerCase(),
    attrs: parseAttrs(m[0]),
  }));
}

const idsIn = (html) => [...html.matchAll(/\sid\s*=\s*(["'])([\s\S]*?)\1/g)].map((m) => m[2]);

function classCount(html, cls) {
  let n = 0;
  for (const m of html.matchAll(/\bclass\s*=\s*(["'])([\s\S]*?)\1/g)) if (m[2].split(/\s+/).includes(cls)) n++;
  return n;
}

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".") || e.name === "node_modules") continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

/** True if every path segment under root matches the on-disk name exactly (catches Windows case slips). */
function existsExactCase(root, target) {
  const r = relative(root, target);
  if (r.startsWith("..")) return true;
  let dir = root;
  for (const seg of r.split(sep).filter(Boolean)) {
    if (!readdirSync(dir).includes(seg)) return false;
    dir = join(dir, seg);
  }
  return true;
}

const GLOSSARY_PAGE = "resources.html";

/** Ids of the glossary terms: <dt id="…"> inside the first <dl class="glossary"> (the formal-definitions list has no ids). */
export function glossaryTerms(html) {
  const dl = html.match(/<dl\b[^>]*class\s*=\s*["'][^"']*\bglossary\b[^"']*["'][^>]*>([\s\S]*?)<\/dl>/i);
  return dl ? [...dl[1].matchAll(/<dt\b[^>]*\bid\s*=\s*(["'])([\s\S]*?)\1/gi)].map((m) => m[2]) : [];
}

export function readRegistry(root) {
  const p = join(root, "OUTLINE.md");
  if (!existsSync(p)) return null;
  const ids = new Set();
  for (const m of readFileSync(p, "utf8").matchAll(/^\|\s*`visualizations\/([a-z0-9-]+)\.js`\s*\|/gm)) ids.add(m[1]);
  return ids;
}

export function checkSite(rootArg) {
  const root = resolve(rootArg);
  const errors = [];
  const err = (file, msg) => errors.push(`${file}: ${msg}`);
  const rel = (p) => relative(root, p).split(sep).join("/");

  const registry = readRegistry(root);
  if (!registry) err("OUTLINE.md", "missing (it holds the visualization registry)");
  else if (!registry.size) err("OUTLINE.md", "visualization registry table not found");

  const cache = new Map();
  const load = (abs) => {
    if (!cache.has(abs)) cache.set(abs, stripComments(readFileSync(abs, "utf8")));
    return cache.get(abs);
  };
  const htmlFiles = walk(root).filter((f) => f.toLowerCase().endsWith(".html"));
  const katexVersions = new Map();

  // ---------- link, anchor, id and external-resource checks: every HTML file ----------
  for (const abs of htmlFiles) {
    const file = rel(abs);
    const html = load(abs);

    // Math that lost its backslashes (e.g. "(operatorname{Li}(x))", or "\to" turned into a tab):
    // the fingerprint of a shell-escaping accident. KaTeX can't render it and no other check sees it.
    const text = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "");
    for (const m of text.matchAll(LATEX_WITHOUT_BACKSLASH)) {
      const line = text.slice(0, m.index + 1).split("\n").length;
      err(file, `line ${line}: LaTeX command "${m[2]}" without its backslash (broken escaping?)`);
    }
    if (text.includes("\t")) err(file, `line ${text.slice(0, text.indexOf("\t")).split("\n").length}: tab character (a stripped "\\t…" LaTeX command?)`);

    const seen = new Set();
    for (const id of idsIn(html)) {
      if (seen.has(id)) err(file, `duplicate id "${id}"`);
      seen.add(id);
    }

    for (const { tag, attrs } of refTags(html)) {
      const url = attrs.href ?? attrs.src;
      if (!url) continue;

      if (/^(https?:)?\/\//i.test(url)) {
        const v = url.match(/katex@([^/]+)\//);
        if (v) katexVersions.set(v[1], [...(katexVersions.get(v[1]) ?? []), file]);
        const isResource = tag !== "a" && !(tag === "link" && !/stylesheet|preload|modulepreload|icon/i.test(attrs.rel ?? ""));
        if (isResource && !ALLOWED_EXTERNAL.some((r) => r.test(url))) {
          err(file, `external ${tag} not on the allow-list in tools/check-site.mjs: ${url}`);
        }
        continue;
      }
      if (/^(mailto|tel|data|javascript):/i.test(url)) continue;
      if (url.startsWith("/")) {
        err(file, `root-relative URL "${url}" breaks on hosts that serve the site from a sub-path; use a relative path`);
        continue;
      }

      const [beforeHash, hash] = url.split("#");
      const pathPart = beforeHash.split("?")[0];
      const target = pathPart ? resolve(dirname(abs), decodeURI(pathPart)) : abs;
      if (!existsSync(target)) {
        err(file, `broken link: ${url}`);
        continue;
      }
      if (!existsExactCase(root, target)) {
        err(file, `link case doesn't match the file on disk (breaks on case-sensitive hosts): ${url}`);
        continue;
      }
      if (statSync(target).isDirectory()) {
        if (!existsSync(join(target, "index.html"))) err(file, `link to a folder with no index.html: ${url}`);
        continue;
      }
      if (hash && target.toLowerCase().endsWith(".html") && !idsIn(load(target)).includes(decodeURIComponent(hash))) {
        err(file, `broken anchor: ${url}`);
      }
    }
  }

  if (katexVersions.size > 1) {
    err("(site)", `mixed KaTeX versions: ${[...katexVersions.keys()].join(", ")}`);
  }

  // ---------- page checks: top-level HTML files ----------
  const pageFiles = htmlFiles.filter((f) => dirname(f) === root).sort();
  const pages = [];
  let refNav = null;
  let refNavFile = null;
  let navHrefs = [];

  for (const abs of pageFiles) {
    const file = rel(abs);
    const name = basename(abs);
    const html = load(abs);

    if (!/<html\b[^>]*\blang\s*=/i.test(html)) err(file, "missing <html lang>");
    if (!/<title>\s*\S[\s\S]*?<\/title>/i.test(html)) err(file, "missing or empty <title>");
    if (!/<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(html)) err(file, "missing viewport meta");

    const nav = html.match(/<nav\b[^>]*aria-label\s*=\s*["']Site["'][^>]*>[\s\S]*?<\/nav>/i);
    if (!nav) {
      err(file, 'missing site nav (<nav aria-label="Site">)');
    } else {
      const current = [...nav[0].matchAll(/<a\b[^>]*aria-current\s*=\s*["']page["'][^>]*>/gi)];
      if (current.length !== 1) {
        err(file, `site nav must mark exactly one link aria-current="page" (found ${current.length})`);
      } else if (parseAttrs(current[0][0]).href !== name) {
        err(file, `site nav marks "${parseAttrs(current[0][0]).href}" as the current page, expected "${name}"`);
      }
      const normalized = nav[0].replace(/\s*aria-current\s*=\s*["']page["']/gi, "").replace(/\s+/g, " ");
      if (refNav === null) {
        refNav = normalized;
        refNavFile = file;
        navHrefs = [...nav[0].matchAll(/<a\b[^>]*>/gi)].map((m) => parseAttrs(m[0]).href);
      } else if (normalized !== refNav) {
        err(file, `site nav differs from the one in ${refNavFile} (nav must be identical on every page)`);
      }
    }

    const refs = refTags(html).map((t) => t.attrs.href ?? t.attrs.src).filter(Boolean);
    for (const asset of REQUIRED_ASSETS) if (!refs.includes(asset)) err(file, `does not load ${asset}`);
    for (const kf of KATEX_FILES) {
      if (!refs.some((r) => /katex@[^/]+\/dist\//.test(r) && r.endsWith(`/dist/${kf}`))) err(file, `does not load KaTeX ${kf}`);
    }

    const finished = classCount(html, "page-brief") === 0;
    const vizIds = [...html.matchAll(/\bdata-viz\s*=\s*(["'])([\s\S]*?)\1/g)].map((m) => m[2]);
    for (const id of vizIds) {
      if (registry?.size && !registry.has(id)) err(file, `data-viz="${id}" is not in the OUTLINE.md visualization registry`);
    }

    if (finished) {
      const todos = classCount(html, "todo");
      const placeholders = classCount(html, "viz-placeholder");
      if (todos) err(file, `finished page (no page brief) still has ${todos} class="todo" placeholder(s)`);
      if (placeholders) err(file, `finished page (no page brief) still has ${placeholders} viz-placeholder(s)`);
      for (const id of new Set(vizIds)) {
        const vf = join(root, "visualizations", `${id}.js`);
        if (!existsSync(vf)) err(file, `uses data-viz="${id}" but visualizations/${id}.js doesn't exist`);
        else if (!MOUNT_EXPORT.test(readFileSync(vf, "utf8"))) err(file, `visualizations/${id}.js does not export mount()`);
      }
    }
    pages.push({ file, finished });
  }

  for (const { file } of pages) {
    if (refNav !== null && !navHrefs.includes(file)) err(file, "page is not linked from the site nav");
  }

  // ---------- pager: prev/next follow the nav order, so the site reads straight through ----------
  // The first page has no "prev"; the last page's "next" goes back to the first.
  for (const { file } of pages) {
    const i = navHrefs.indexOf(file);
    if (i < 0) continue;
    const pager = load(join(root, file)).match(/<nav\b[^>]*class\s*=\s*["']pager["'][^>]*>[\s\S]*?<\/nav>/i);
    if (!pager) {
      err(file, 'missing pager (<nav class="pager">)');
      continue;
    }
    const hrefOf = (cls) => {
      const a = [...pager[0].matchAll(/<a\b[^>]*>/gi)].map((m) => parseAttrs(m[0])).find((x) => (x.class ?? "").split(/\s+/).includes(cls));
      return a?.href ?? null;
    };
    const wantPrev = i > 0 ? navHrefs[i - 1] : null;
    const wantNext = navHrefs[(i + 1) % navHrefs.length];
    if (hrefOf("prev") !== wantPrev) err(file, `pager "prev" is ${hrefOf("prev") ?? "missing"}, expected ${wantPrev ?? "none"}`);
    if (hrefOf("next") !== wantNext) err(file, `pager "next" is ${hrefOf("next") ?? "missing"}, expected ${wantNext}`);
  }

  // ---------- glossary: every term is used, every link into it resolves ----------
  const glossaryFile = join(root, GLOSSARY_PAGE);
  if (existsSync(glossaryFile)) {
    const terms = glossaryTerms(load(glossaryFile));
    if (!terms.length) err(GLOSSARY_PAGE, '<dl class="glossary"> with <dt id="…"> terms not found');
    const allIds = new Set(idsIn(load(glossaryFile)));
    const linked = new Set();
    for (const abs of pageFiles) {
      const file = rel(abs);
      if (file === GLOSSARY_PAGE) continue;
      for (const { attrs } of refTags(load(abs))) {
        const m = (attrs.href ?? "").match(/^resources\.html#(.+)$/);
        if (!m) continue;
        const id = decodeURIComponent(m[1]);
        if (terms.includes(id)) linked.add(id);
        else if (!allIds.has(id)) err(file, `link to unknown glossary term: resources.html#${id}`);
      }
    }
    for (const id of terms) if (!linked.has(id)) err(GLOSSARY_PAGE, `glossary term "${id}" is not linked from any other page`);
  }

  return { errors, pages };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const root = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), "..");
  const { errors, pages } = checkSite(root);
  const pending = pages.filter((p) => !p.finished);
  console.log(`${pages.length} pages: ${pages.length - pending.length} finished, ${pending.length} pending`);
  if (pending.length) console.log(`  pending: ${pending.map((p) => p.file).join(", ")}`);
  if (errors.length) {
    console.error(`\n${errors.length} problem(s):`);
    for (const e of errors) console.error(`  ${e}`);
    process.exit(1);
  }
  console.log("All checks passed.");
}
