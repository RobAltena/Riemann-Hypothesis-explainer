# Visualizations

One self-contained ES module per visualization. The full list, with what each one illustrates and
which pages use it, is the **Visualization registry** in `../OUTLINE.md`.

## Mount contract

```js
// visualizations/example.js
export function mount(container, options = {}) {
  // Create a <canvas> or <svg> inside `container`, plus any controls (sliders, buttons).
  // Size to the container's width; redraw on resize.
  return {
    // Must leave `container` empty and stop everything it started: window/document listeners,
    // ResizeObservers, setInterval timers, requestAnimationFrame loops.
    destroy() {},
  };
}
```

## Testing a visualization

Run `node tools/serve.mjs`, then open `http://localhost:8000/visualizations/test.html?viz=<id>`
(optionally `&opts=<json>`). The harness mounts the viz on its own, offers width presets
(375/600/900), a resizable frame and a light/dark toggle. **Destroy** reports anything left behind
(DOM nodes, global listeners, observers, timers, animation frames). `node tools/browser-check.mjs`
runs the same mount → destroy → remount cycle automatically for every built visualization.
`?viz=_selftest` loads a fixture that shows the harness itself works.

Pages mount into the placeholder figure:

```html
<figure class="viz" data-viz="prime-staircase"></figure>
<script type="module">
  import { mount } from "./visualizations/prime-staircase.js";
  mount(document.querySelector('[data-viz="prime-staircase"]'), { xMax: 1000 });
</script>
```

## Rules

- Every visualization illustrates a specific concept the surrounding text explains — no decoration.
- Shared math (complex arithmetic, ζ(s), primes) comes from `../js/math/`, not copied per file.
- Plain `<canvas>`/SVG; only add a CDN library if hand-rolling would be genuinely painful.
- Read colours from CSS custom properties so light and dark themes both work.
- Provide a short text alternative (`aria-label` or a caption) describing what the picture shows.
