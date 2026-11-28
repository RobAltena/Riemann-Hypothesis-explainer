// Behaviour checks for built visualizations, run by tools/browser-check.mjs inside
// visualizations/test.html?viz=<id> after the mount/destroy/remount cycle.
//
// Each check is a JavaScript expression evaluated in the harness page (top-level await allowed,
// `host` is the mounted container). It must evaluate to true, or to a string describing the failure.
// These encode each build step's "Verify" list from OUTLINE.md.

const helpers = `
  const host = document.querySelector("#host");
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const button = (label) => [...host.querySelectorAll("button")].find((b) => b.textContent.trim() === label);
  const text = () => host.textContent.replace(/\\s+/g, " ");
  const setInput = async (el, value, event = "change") => { el.value = String(value); el.dispatchEvent(new Event(event)); await sleep(50); };
`;
const check = (name, body) => ({ name, expression: `(async () => { ${helpers} ${body} })()` });

export const EXPECTATIONS = {
  sieve: [
    check("running the sieve to 100 leaves exactly 25 numbers", `
      button("Reset").click(); await sleep(20);
      button("Finish").click(); await sleep(20);
      return text().includes("not crossed out: 25") && text().includes("Primes confirmed: 25") || "readout: " + text();
    `),
    check("stepping crosses out multiples of 2 first, then stops after 7", `
      button("Reset").click(); await sleep(20);
      button("Next step").click(); await sleep(20);
      if (!text().includes("2 is prime")) return "first step: " + text();
      for (let i = 0; i < 4; i++) button("Next step").click();
      await sleep(20);
      return (button("Next step").disabled && text().includes("every number left is prime")) || "after 5 steps: " + text();
    `),
  ],
  "partial-sums": [
    check("at s = 2 the sum settles on 1.6449… with ζ(2) = π²/6 as its limit", `
      button("s = 2").click(); await sleep(150);
      const t = text();
      return (t.includes("after 1,000,000 terms the sum is 1.6449331") && t.includes("ζ(2) = 1.6449341 = π²/6")) || "readout: " + t;
    `),
    check("at s = 1 the sum keeps growing like ln N + γ, with no limit", `
      button("s = 1").click(); await sleep(150);
      const t = text();
      return (t.includes("the sum is 14.3927") && t.includes("ln N + γ = 14.3927") && t.includes("There is no limit")) || "readout: " + t;
    `),
    check("at s = 1.1 the sum is still far from its limit after a million terms", `
      button("s = 1.1").click(); await sleep(150);
      const t = text();
      return (t.includes("the sum is 8.0725622") && t.includes("ζ(1.1) = 10.5844")) || "readout: " + t;
    `),
  ],
  "euler-product": [
    check("at s = 2 and N = 1000, sum and product are both close to π²/6, the product closer", `
      const input = host.querySelector('input[type="number"]');
      await setInput(input, 1000);
      const t = text();
      return (t.includes("sum of the first 1,000 terms = 1.643935") && t.includes("product over the 168 primes ≤ 1,000 = 1.644725")
        && t.includes("ζ(2) = 1.644934 = π²/6")) || "readout: " + t;
    `),
    check("at N = 10 the product uses only the primes 2, 3, 5, 7", `
      const input = host.querySelector('input[type="number"]');
      await setInput(input, 10);
      return text().includes("product over the 4 primes ≤ 10") || "readout: " + text();
    `),
  ],
  "complex-spiral": [
    check("the tip of the chain at s = 2 lands on 1.645 + 0i", `
      button("s = 2").click(); await sleep(150);
      const m = text().match(/the chain ends at ([−\\d.]+)\\./);
      return (text().includes("s = 2, N = 100,000 terms") && m && Number(m[1]).toFixed(3) === "1.645") || "readout: " + text();
    `),
    check("at s = 2 + 3i the tip matches zeta.js to 3 decimal places", `
      const { zeta } = await import("../js/math/zeta.js");
      button("s = 2 + 3i").click(); await sleep(150);
      const m = text().match(/s = 2 \\+ 3i, N = 100,000 terms: the chain ends at ([\\d.]+) − ([\\d.]+)i\\./);
      if (!m) return "readout: " + text();
      const z = zeta({ re: 2, im: 3 });
      return (Number(m[1]).toFixed(3) === z.re.toFixed(3) && (-Number(m[2])).toFixed(3) === z.im.toFixed(3)) || "tip " + m[1] + ", " + m[2] + " vs " + z.re + ", " + z.im;
    `),
    check("with σ ≤ 1 the readout says the chain never settles", `
      button("s = 0.7 + 5i").click(); await sleep(150);
      return text().includes("the sum has no value here") || "readout: " + text();
    `),
  ],
  "domain-coloring": [
    ...[["z2-1", 1, 1, "z² − 1: zero at 1, one colour cycle"], ["z2-1", -1, 1, "z² − 1: zero at −1, one colour cycle"],
        ["inv", 0, -1, "1/z: pole at 0, cycle reversed"], ["z2", 0, 2, "z²: double zero at 0, two cycles"]].map(([fn, x0, expected, name]) =>
      check(name + " (read from the drawn pixels)", `
        const dc = await import("./lib/domain-color.js");
        host.querySelector('button[data-fn="${fn}"]').click(); await sleep(50);
        const cv = host.querySelector("canvas.dc-image");
        const [xmin, xmax, ymin, ymax] = cv.dataset.window.split(" ").map(Number);
        const ctx = cv.getContext("2d");
        const px = (re, im) => [...ctx.getImageData(Math.floor((re - xmin) / (xmax - xmin) * cv.width), Math.floor((ymax - im) / (ymax - ymin) * cv.height), 1, 1).data].slice(0, 3);
        const ring = Array.from({ length: 72 }, (_, j) => px(${x0} + 0.3 * Math.cos(j * Math.PI / 36), 0.3 * Math.sin(j * Math.PI / 36)));
        const w = dc.hueWinding(ring);
        const centre = px(${x0}, 0);
        const shade = ${expected} > 0 ? Math.max(...centre) < 40 : Math.min(...centre) > 215;
        return (w === ${expected} && shade) || "winding " + w + ", centre colour " + centre;
      `)),
    check("legend ring and bar use the same colours as the image", `
      const dc = await import("./lib/domain-color.js");
      const ring = host.querySelector("canvas.dc-ring");
      const n = ring.width, ctx = ring.getContext("2d");
      const at = (x, y) => [...ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data].slice(0, 3);
      const r = n * 0.39; // mid-annulus
      const cases = [[0, dc.colorFor(1, 0)], [90, dc.colorFor(0, 1)], [180, dc.colorFor(-1, 0)], [270, dc.colorFor(0, -1)]];
      for (const [a, want] of cases) {
        const got = at(n / 2 + r * Math.cos(a * Math.PI / 180), n / 2 - r * Math.sin(a * Math.PI / 180));
        if (got.some((v, i) => Math.abs(v - want[i]) > 30)) return "ring at " + a + "°: " + got + " vs " + want;
      }
      const bar = host.querySelector("canvas.dc-bar"), b = bar.getContext("2d");
      const left = [...b.getImageData(0, 1, 1, 1).data], right = [...b.getImageData(bar.width - 1, 1, 1, 1).data];
      if (Math.max(...left.slice(0, 3)) > 20 || Math.min(...right.slice(0, 3)) < 235) return "bar ends: " + left + " / " + right;
      return /red → positive real/.test(text()) && /Brightness = size/.test(text()) || "legend text: " + text();
    `),
    // ζ as continuation.html shows it: mounted separately with the page's options, read from pixels.
    check("ζ: pole at 1, trivial zeros at −2, −4, −6, first zeros at ½ ± 14.13i, mirror-symmetric across the real axis", `
      const dc = await import("./lib/domain-color.js");
      const { mount } = await import("./domain-coloring.js");
      const box = document.createElement("div");
      box.style.width = "343px";
      document.body.append(box);
      const inst = mount(box, { fn: "zeta", functions: ["zeta"] });
      try {
        const cv = box.querySelector("canvas.dc-image");
        for (let i = 0; i < 300 && cv.dataset.rendered !== "true"; i++) await sleep(50);
        if (cv.dataset.rendered !== "true") return "ζ image did not finish rendering";
        if (box.querySelector("button")) return "single-function mount should not show buttons";
        const [xmin, xmax, ymin, ymax] = cv.dataset.window.split(" ").map(Number);
        const ctx = cv.getContext("2d");
        const px = (re, im) => [...ctx.getImageData(Math.floor((re - xmin) / (xmax - xmin) * cv.width), Math.floor((ymax - im) / (ymax - ymin) * cv.height), 1, 1).data].slice(0, 3);
        const wind = (x0, y0, r) => dc.hueWinding(Array.from({ length: 96 }, (_, j) => px(x0 + r * Math.cos(j * Math.PI / 48), y0 + r * Math.sin(j * Math.PI / 48))));
        const problems = [];
        if (wind(1, 0, 0.8) !== -1 || Math.min(...px(1, 0)) < 215) problems.push("pole at 1: winding " + wind(1, 0, 0.8) + ", colour " + px(1, 0));
        for (const x0 of [-2, -4, -6]) {
          const w = wind(x0, 0, 0.8), col = px(x0, 0);
          if (w !== 1 || Math.max(...col) > 60) problems.push("zero at " + x0 + ": winding " + w + ", colour " + col);
        }
        for (const y0 of [14.134725, -14.134725]) {
          const w = wind(0.5, y0, 1), col = px(0.5, y0);
          if (w !== 1 || Math.max(...col) > 60) problems.push("zero at ½ + " + y0 + "i: winding " + w + ", colour " + col);
        }
        // mirror: brightness equal and hue reflected (h ↔ 360 − h) at points s and s̄
        let bad = 0, total = 0;
        for (let x = xmin + 0.5; x < xmax; x += (xmax - xmin) / 15) for (let y = 0.7; y < ymax; y += ymax / 12) {
          const a = px(x, y), b = px(x, -y);
          total++;
          const la = Math.max(...a) + Math.min(...a), lb = Math.max(...b) + Math.min(...b);
          const ha = dc.rgbHue(a), hb = dc.rgbHue(b);
          const d = ((ha + hb) % 360 + 360) % 360; // reflected hues add up to 0 (mod 360)
          const hueOk = Number.isNaN(ha) || Number.isNaN(hb) || Math.min(d, 360 - d) < 20;
          if (Math.abs(la - lb) > 30 || !hueOk) bad++;
        }
        if (bad > total * 0.05) problems.push("mirror symmetry: " + bad + " of " + total + " sample pairs differ");
        if (!box.textContent.includes("ζ(s): the pole is at s = 1")) problems.push("readout: " + box.textContent);
        // colour only: the trivial zeros are no longer hidden in the dark band
        const toggle = box.querySelector("input.dc-brightness");
        toggle.checked = false;
        toggle.dispatchEvent(new Event("change"));
        for (let i = 0; i < 300 && cv.dataset.rendered !== "true"; i++) await sleep(50);
        for (const x0 of [-2, -4, -6]) {
          const near = px(x0 + 0.5, 0.5);
          if (wind(x0, 0, 0.8) !== 1 || Math.max(...near) < 200) problems.push("colour-only zero at " + x0 + ": winding " + wind(x0, 0, 0.8) + ", colour beside it " + near);
        }
        if (box.querySelector("canvas.dc-bar").parentElement.style.display !== "none") problems.push("brightness key still shown in colour-only mode");
        return problems.length ? problems.join("; ") : true;
      } finally {
        inst.destroy();
        box.remove();
      }
    `),
  ],
  "grid-warp": [
    check("five function buttons; ζ settings hidden; slider to the end shows the image", `
      if (host.querySelectorAll("button[data-fn]").length !== 5) return "buttons: " + host.querySelectorAll("button[data-fn]").length;
      const sel = host.querySelector("select");
      if (sel && sel.closest(".viz-controls").style.display !== "none") return "ζ settings visible for simple functions";
      const cv = host.querySelector("canvas");
      await setInput(host.querySelector('input[type="range"]'), 1000, "input");
      return (cv.dataset.lambda === "1.000" && text().includes("image f(z)")) || "lambda " + cv.dataset.lambda;
    `),
    check("Play runs the animation to the image, then offers to play back", `
      await setInput(host.querySelector('input[type="range"]'), 0, "input");
      button("Play ▶").click();
      const cv = host.querySelector("canvas");
      for (let i = 0; i < 100 && !button("Play back ◀"); i++) await sleep(50);
      return (cv.dataset.lambda === "1.000" && !!button("Play back ◀")) || "lambda " + cv.dataset.lambda;
    `),
    check("switching function rebuilds, and the legend lists zeros/poles", `
      host.querySelector('button[data-fn="inv"]').click(); await sleep(50);
      const cv = host.querySelector("canvas");
      if (cv.dataset.fn !== "inv" || !text().includes("✕ pole") || text().includes("● zero")) return "inv: " + text();
      host.querySelector('button[data-fn="mobius"]').click(); await sleep(50);
      return (cv.dataset.fn === "mobius" && text().includes("● zero") && text().includes("✕ pole")) || "mobius: " + text();
    `),
    check("ζ as continuation.html mounts it: no buttons, settings shown and working", `
      const { mount } = await import("./grid-warp.js");
      const box = document.createElement("div");
      box.style.width = "343px";
      document.body.append(box);
      const inst = mount(box, { fn: "zeta", functions: ["zeta"] });
      try {
        if (box.querySelector("button[data-fn]")) return "single-function mount should not show buttons";
        const sels = box.querySelectorAll("select");
        if (sels.length !== 2 || sels[0].closest(".viz-controls").style.display === "none") return "settings missing";
        sels[0].value = "1.1"; sels[0].dispatchEvent(new Event("change"));
        sels[1].value = "20"; sels[1].dispatchEvent(new Event("change"));
        const cv = box.querySelector("canvas");
        return (cv.dataset.ready === "true" && cv.dataset.fn === "zeta" && /1\\.1 ≤ Re\\(s\\)|ζ\\(s\\) on part/.test(cv.getAttribute("aria-label"))) || "aria: " + cv.getAttribute("aria-label");
      } finally {
        inst.destroy();
        box.remove();
      }
    `),
    check("full ζ as continuation.html mounts it: one height setting, 'Highlighted lines only' works, height switch rebuilds", `
      const { mount } = await import("./grid-warp.js");
      const box = document.createElement("div");
      box.style.width = "600px";
      document.body.append(box);
      const inst = mount(box, { fn: "zeta-full", functions: ["zeta-full"], lambda: 1 });
      try {
        const sels = box.querySelectorAll("select");
        if (sels.length !== 1) return "settings: " + sels.length + " selects";
        const only = box.querySelector(".gw-special-only");
        if (!only || only.style.display === "none") return "no 'Highlighted lines only' box";
        const cv = box.querySelector("canvas");
        if (cv.dataset.fn !== "zeta-full" || cv.dataset.lambda !== "1.000") return "fn/lambda " + cv.dataset.fn + " " + cv.dataset.lambda;
        only.querySelector("input").click(); await sleep(50);
        sels[0].value = "15"; sels[0].dispatchEvent(new Event("change")); await sleep(50);
        return (cv.dataset.ready === "true" && /critical line/.test(box.textContent)) || "legend: " + box.textContent;
      } finally {
        inst.destroy();
        box.remove();
      }
    `),
  ],
  "geometric-continuation": [
    check("at x = 0.5 the partial sums approach 2", `
      button("x = 0.5").click(); await sleep(100);
      const t = text();
      return (t.includes("partial sums 1, 1.5, 1.75, 1.875, 1.9375") && t.includes("after 20 terms: 1.999998") && t.includes("approach 1/(1 − x) = 2.")) || "readout: " + t;
    `),
    check("at x = 2 the partial sums diverge while 1/(1 − x) = −1 is shown", `
      button("x = 2").click(); await sleep(100);
      const t = text();
      return (t.includes("partial sums 1, 3, 7, 15, 31") && t.includes("never settle") && t.includes("1/(1 − x) = −1 is a perfectly good number")) || "readout: " + t;
    `),
    check("at x = −1 the partial sums alternate 1, 0, 1, 0 while 1/(1 − x) = 0.5", `
      button("x = −1").click(); await sleep(100);
      const t = text();
      return (t.includes("partial sums 1, 0, 1, 0, 1") && t.includes("1/(1 − x) = 0.5")) || "readout: " + t;
    `),
  ],
  "critical-strip": [
    check("zeros come from data/zeros.json: 29 up to t = 100, all 10,000 in the full view", `
      const d = await (await fetch("../data/zeros.json")).json();
      for (let i = 0; i < 100 && !text().includes("Showing"); i++) await sleep(50);
      button("up to 100").click(); await sleep(50);
      const n100 = d.zeros.filter((g) => g <= 100).length;
      if (!text().includes("Showing the " + n100 + " non-trivial zeros with 0 < t ≤ 100")) return "t ≤ 100: " + text();
      button("all 10,000").click(); await sleep(50);
      return text().includes("all 10,000 zeros in this site's table") || "all: " + text();
    `),
    check("pointing at the first zero reads ½ + 14.134725i at the correct height", `
      for (let i = 0; i < 100 && !text().includes("Showing"); i++) await sleep(50);
      button("t up to 30").click(); await sleep(50);
      const cv = host.querySelector("canvas");
      const m = JSON.parse(cv.dataset.map);
      const r = cv.getBoundingClientRect();
      const x = m.l + (0.5 - m.xmin) / (m.xmax - m.xmin) * m.w, y = m.t + (m.ymax - 14.134725) / (m.ymax - m.ymin) * m.h;
      cv.dispatchEvent(new PointerEvent("pointermove", { clientX: r.left + x, clientY: r.top + y, bubbles: true }));
      await sleep(50);
      return text().includes("Zero #1: ½ + 14.134725i") || "readout: " + text();
    `),
    check("zero-free overlay (evidence page options) is drawn from the formula's edge, not by eye", `
      const { mount, zeroFreeEdge, ZERO_FREE } = await import("./critical-strip.js");
      const box = document.createElement("div");
      box.style.width = "600px";
      document.body.append(box);
      const inst = mount(box, { tMax: 100, xRange: [-0.15, 1.15], zeroFree: true });
      try {
        await sleep(100);
        const cv = box.querySelector("canvas");
        const m = JSON.parse(cv.dataset.map);
        const k = cv.width / cv.clientWidth;
        const ctx = cv.getContext("2d");
        const px = (s, t) => [...ctx.getImageData(Math.round(k * (m.l + (s - m.xmin) / (m.xmax - m.xmin) * m.w)), Math.round(k * (m.t + (m.ymax - t) / (m.ymax - m.ymin) * m.h)), 1, 1).data].slice(0, 3);
        const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 6);
        const problems = [];
        for (const t of [9.3, 41.3, 77.7, -63.1]) {
          const edge = zeroFreeEdge(t), w = 1 - edge;
          const inside = px(edge + 0.4 * w, t), outside = px(edge - 0.6 * w, t), mirror = px(0.6 * w, t), plain = px(0.3, t);
          if (same(inside, outside)) problems.push("t = " + t + ": no band right of the edge");
          if (!same(outside, plain)) problems.push("t = " + t + ": shading left of the edge " + outside + " vs " + plain);
          if (!same(mirror, inside)) problems.push("t = " + t + ": mirror band missing near σ = 0");
        }
        if (!box.textContent.includes("1 − 1/(" + ZERO_FREE.R0 + " ln|t|)")) problems.push("readout doesn't quote the formula: " + box.textContent);
        return problems.length ? problems.join("; ") : true;
      } finally {
        inst.destroy();
        box.remove();
      }
    `),
    check("trivial zeros, pole, critical strip and critical line are labelled", `
      const label = host.querySelector("canvas").getAttribute("aria-label");
      return ["critical strip", "critical line σ = ½", "pole at s = 1", "trivial zeros at −2, −4, −6"].every((w) => label.includes(w)) || "aria-label: " + label;
    `),
  ],
  "verification-history": [
    check("loads every record from the JSON, from Riemann's 3 to Platt–Trudgian's 12,363,153,437,138", `
      for (let i = 0; i < 100 && text().includes("Loading"); i++) await sleep(50);
      const t = text();
      return (t.includes("From 3 zeros (Riemann, c. 1859) to 12,363,153,437,138 (D. Platt and T. Trudgian, 2021)")) || "readout: " + t;
    `),
    check("pointing at a record shows its details and its source", `
      const d = await (await fetch("../data/verification-history.json")).json();
      const cv = host.querySelector("canvas[role=img]");
      const m = JSON.parse(cv.dataset.map);
      const r = cv.getBoundingClientRect();
      const out = [];
      for (const e of [d.entries[6], d.entries.at(-1)]) {
        const x = m.l + (e.year - m.xmin) / (m.xmax - m.xmin) * m.w, y = m.t + (m.ymax - Math.log10(e.zeros)) / (m.ymax - m.ymin) * m.h;
        cv.dispatchEvent(new PointerEvent("pointermove", { clientX: r.left + x, clientY: r.top + y, bubbles: true }));
        await sleep(50);
        if (!text().includes(e.who) || !text().includes("Source: " + e.source)) out.push(e.year + ": " + text());
      }
      return out.length ? out.join(" | ") : true;
    `),
  ],
  "z-function": [
    check("sign changes line up with data/zeros.json (first zeros, near 1,000, Lehmer's pair)", `
      for (let i = 0; i < 100 && !text().includes("in the table"); i++) await sleep(50);
      const out = [];
      for (const label of ["First zeros", "Near t = 1,000", "Lehmer's pair (t ≈ 7005)"]) {
        button(label).click(); await sleep(400);
        const m = text().match(/changes sign (\\d+) times?(, once at each of the (\\d+) zero)?/);
        if (!m || !m[2] || m[1] !== m[3]) out.push(label + ": " + text());
      }
      return out.length ? out.join(" | ") : true;
    `),
    check("hover readout at the first zero is within 0.01 of 14.1347", `
      button("First zeros").click(); await sleep(400);
      const cv = host.querySelector("canvas");
      const m = JSON.parse(cv.dataset.map);
      const r = cv.getBoundingClientRect();
      const x = m.l + (14.1347 - m.xmin) / (m.xmax - m.xmin) * m.w;
      cv.dispatchEvent(new PointerEvent("pointermove", { clientX: r.left + x, clientY: r.top + m.t + 20, bubbles: true }));
      await sleep(50);
      const hit = text().match(/t = ([\\d.]+): Z\\(t\\) = (−?[-\\d.]+)\\. Nearest zero in the table: #1, at t = 14\\.134725/);
      return (hit && Math.abs(Number(hit[1]) - 14.1347) < 0.01) || "readout: " + text();
    `),
  ],
  "zeta-curve": [
    check("at σ = 0.5 the curve passes through the origin near t ≈ 14.13", `
      button("σ = 0.5").click(); await sleep(300);
      return /σ = 0\\.5, t from 0 to 20\\.00: the curve passes through 0 at t ≈ 14\\.134/.test(text()) || "readout: " + text();
    `),
    check("at σ = 0.6 it visibly misses (closest approach about 0.08)", `
      button("σ = 0.6").click(); await sleep(300);
      return /the curve misses 0\\. Its closest approach is \\|ζ\\| = 0\\.07\\d\\d, at t ≈ 14\\.13/.test(text()) || "readout: " + text();
    `),
  ],
  "explicit-formula": [
    check("with N = 0 only the smooth term is shown", `
      for (let i = 0; i < 100 && text().includes("Loading"); i++) await sleep(50);
      const range = host.querySelector('input[type="range"]');
      await setInput(range, 0, "input"); await sleep(150);
      const t = text();
      return (t.includes("N = 0: with no zeros the formula is just the smooth part") && t.includes("formula with no zeros: smooth part only")) || "readout: " + t;
    `),
    check("as N grows, the steps appear at prime powers (jumps of ≈ ln 7 at 7 and ≈ ln 2 at 8)", `
      for (let i = 0; i < 100 && text().includes("Loading"); i++) await sleep(50);
      const range = host.querySelector('input[type="range"]');
      await setInput(range, range.max, "input"); await sleep(400);
      const look = host.querySelector('input[type="number"]');
      const valueAt = async (x) => {
        await setInput(look, x); await sleep(50);
        const m = text().match(/the formula gives (−?-?[\\d.]+)/);
        return m ? Number(m[1].replace("−", "-")) : NaN;
      };
      const j7 = (await valueAt(7.1)) - (await valueAt(6.9));
      const j8 = (await valueAt(8.1)) - (await valueAt(7.9));
      const j10 = (await valueAt(10.1)) - (await valueAt(9.9));
      return (text().includes("N = 1000") && Math.abs(j7 - Math.log(7)) < 0.15 && Math.abs(j8 - Math.log(2)) < 0.15 && Math.abs(j10) < 0.15)
        || "jumps: 7 → " + j7 + ", 8 → " + j8 + ", 10 → " + j10 + "; " + text();
    `),
    check("the readout names the true ψ(x) and the prime powers it counts", `
      const look = host.querySelector('input[type="number"]');
      await setInput(look, 10.5); await sleep(50);
      return text().includes("the true ψ(x) = 7.832, from the prime powers 2, 3, 4, 5, 7, 8, 9.") || "readout: " + text();
    `),
  ],
  "zero-spacing": [
    check("spacing view: all 10,000 zeros, mean gap 1, small gaps rare (zeros repel), Lehmer's pair smallest", `
      for (let i = 0; i < 100 && text().includes("Loading"); i++) await sleep(50);
      button("zeros 1–10,000").click(); button("gaps to the next zero").click(); await sleep(100);
      const t = text();
      if (!t.includes("9,999 gaps, average 1.000") || !t.includes("0.25: 0.96% of them; GUE (surmise) predicts 1.6%, independent random points 22.1%")
        || !t.includes("between zeros #6,709 and #6,710")) return "readout: " + t;
      const bars = JSON.parse(host.querySelector("canvas").dataset.bars);
      const area = bars.reduce((s, v) => s + v * 0.1, 0);
      // near 0 the zeros' histogram is tiny (Poisson would be ≈ 0.95); near the mean it is ≈ 1
      return (bars.length === 30 && bars[0] < 0.05 && Math.max(...bars.slice(7, 12)) > 0.85 && Math.abs(area - 1) < 0.01) || "bars: " + bars.join(",") + " area " + area;
    `),
    check("pair-correlation view follows Montgomery's curve, not the flat Poisson line", `
      for (let i = 0; i < 100 && text().includes("Loading"); i++) await sleep(50);
      button("zeros 1–10,000").click(); button("all pairs (pair correlation)").click(); await sleep(300);
      const t = text();
      if (!t.includes("Montgomery's curve gives 0.226") || !host.querySelector(".viz-legend").textContent.includes("1 − (sin πu/πu)²")) return "readout: " + t;
      const bars = JSON.parse(host.querySelector("canvas").dataset.bars);
      const near = (bars[0] + bars[1] + bars[2]) / 3, far = bars.slice(15).reduce((s, v) => s + v, 0) / 15;
      return (near < 0.15 && far > 0.9 && far < 1.1) || "near " + near + ", far " + far;
    `),
    check("the range buttons change the data (1–1,000 has 999 gaps; 5,001–10,000 has 4,999)", `
      for (let i = 0; i < 100 && text().includes("Loading"); i++) await sleep(50);
      button("gaps to the next zero").click();
      button("zeros 1–1,000").click(); await sleep(50);
      if (!text().includes("zeros 1–1,000: 999 gaps")) return "1–1000: " + text();
      button("zeros 5,001–10,000").click(); await sleep(50);
      return text().includes("zeros 5,001–10,000: 4,999 gaps") || "5001–10000: " + text();
    `),
  ],
  mertens: [
    check("the readout at x = 1000 matches primes.js (M(1000) = 2)", `
      const { mertens } = await import("../js/math/primes.js");
      const look = host.querySelector('input[type="number"]');
      await setInput(look, 1000);
      const m = mertens(1000);
      return (m === 2 && text().includes("M(1,000) = " + m + ":")) || "primes.js: " + m + "; readout: " + text();
    `),
    check("the ±√x envelope is drawn (pixels in the envelope colour on both curves)", `
      button("x up to 100,000").click(); await sleep(400);
      const cv = host.querySelector("canvas");
      const m = JSON.parse(cv.dataset.map);
      const k = cv.width / cv.clientWidth;
      const ctx = cv.getContext("2d");
      const want = getComputedStyle(document.documentElement).getPropertyValue("--series-2").trim();
      const probe = document.createElement("canvas").getContext("2d");
      probe.fillStyle = want; probe.fillRect(0, 0, 1, 1);
      const rgb = [...probe.getImageData(0, 0, 1, 1).data].slice(0, 3);
      const near = (x, y) => {
        const px = Math.round(k * (m.l + (x - m.xmin) / (m.xmax - m.xmin) * m.w));
        const py = Math.round(k * (m.t + (m.ymax - y) / (m.ymax - m.ymin) * m.h));
        const d = ctx.getImageData(px - 4, py - 4, 9, 9).data;
        for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - rgb[0]) + Math.abs(d[i + 1] - rgb[1]) + Math.abs(d[i + 2] - rgb[2]) < 40) return true;
        return false;
      };
      const out = [];
      for (const x of [20000, 50000, 90000]) for (const s of [1, -1]) if (!near(x, s * Math.sqrt(x))) out.push((s > 0 ? "+" : "−") + "√x at " + x);
      const legend = host.querySelector(".viz-legend").textContent;
      if (!legend.includes("±√x")) out.push("legend: " + legend);
      return out.length ? "no envelope pixels: " + out.join(", ") : true;
    `),
    check("at 10 million the walk stays inside ±√x, and the comparison walk can be shown", `
      button("x up to 10 million").click(); await sleep(1500);
      const look = host.querySelector('input[type="number"]');
      await setInput(look, 10000000);
      if (!text().includes("M(10,000,000) = 1,037:")) return "readout: " + text();
      const box = host.querySelector('input[type="checkbox"]');
      box.checked = true; box.dispatchEvent(new Event("change")); await sleep(200);
      return text().includes("The coin-flip walk is at") && host.querySelector(".viz-legend").textContent.includes("coin-flip") || "walk: " + text();
    `),
  ],
  robin: [
    check("the violation at n = 5040 is shown, and none above 5040 in the plotted range", `
      const { robinScan, ROBIN_LAST } = await import("../js/math/criteria.js");
      const look = host.querySelector('input[type="number"]');
      await setInput(look, 5040);
      const t = text();
      if (!t.includes("n = 5,040 = 2⁴·3²·5·7: σ(n) = 19,344") || !t.includes("1.7910 ≥ e^γ: this n breaks the inequality")) return "5040: " + t;
      await setInput(look, 10080);
      if (!text().includes("1.7558 < e^γ: the inequality holds")) return "10080: " + text();
      const out = [];
      for (const label of ["n up to 10,000", "n up to 100,000", "n up to 1 million"]) {
        button(label).click(); await sleep(label.includes("million") ? 1500 : 400);
        const nMax = { "n up to 10,000": 1e4, "n up to 100,000": 1e5, "n up to 1 million": 1e6 }[label];
        const { violations } = robinScan(nMax);
        const t2 = text();
        if (violations.some((n) => n > ROBIN_LAST) || !t2.includes(violations.length + " numbers break the inequality, the largest being 5,040") || !t2.includes("Above 5040, none does")) out.push(label + ": " + t2);
      }
      return out.length ? out.join(" | ") : true;
    `),
    check("the 5040 dot is drawn in the violation colour, above the e^γ line", `
      button("n up to 100,000").click(); await sleep(400);
      await setInput(host.querySelector('input[type="number"]'), 100); // move the readout's marker line off 5040
      const cv = host.querySelector("canvas");
      const m = JSON.parse(cv.dataset.map);
      const k = cv.width / cv.clientWidth;
      const ctx = cv.getContext("2d");
      const probe = document.createElement("canvas").getContext("2d");
      probe.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--series-2").trim(); probe.fillRect(0, 0, 1, 1);
      const rgb = [...probe.getImageData(0, 0, 1, 1).data].slice(0, 3);
      const at = (lx, r) => [...ctx.getImageData(Math.round(k * (m.l + (lx - m.xmin) / (m.xmax - m.xmin) * m.w)), Math.round(k * (m.t + (m.ymax - r) / (m.ymax - m.ymin) * m.h)), 1, 1).data].slice(0, 3);
      const p = at(Math.log10(5040), 19344 / (5040 * Math.log(Math.log(5040))));
      const ok = p.every((v, i) => Math.abs(v - rgb[i]) < 30);
      return ok || "pixel at 5040: " + p + " want " + rgb;
    `),
  ],
  "prime-staircase": [
    check("readout at x = 1000 shows π(x) = 168", `
      return text().includes("x = 1,000:") && text().includes("π(x) = 168") || "readout: " + text();
    `),
    check("looking up x = 100 and x = 10,000,000 gives π = 25 and 664,579", `
      const input = host.querySelector('input[type="number"]');
      await setInput(input, 100);
      if (!text().includes("π(x) = 25 ")) return "x = 100: " + text();
      await setInput(input, 1e7);
      return text().includes("π(x) = 664,579") || "x = 10^7: " + text();
    `),
    check("differences view shows Li(x) − π(x) above zero and x/ln x − π(x) below at x = 10^7", `
      const input = host.querySelector('input[type="number"]');
      await setInput(input, 1e7);
      button("Differences").click(); await sleep(50);
      const t = text();
      return (t.includes("Li(x) − π(x) ≈ +338.4") && t.includes("x/ln x − π(x) ≈ −44,158.3")) || "readout: " + t;
    `),
  ],
};
