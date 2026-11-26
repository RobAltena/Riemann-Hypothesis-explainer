// Shared page behaviour that needs ES modules: mounting the interactive figures.
// (Math rendering lives in js/katex-init.js, a classic script, so it also works from file://.)

// Mount every built visualization:
//   <figure class="viz" data-viz="id" data-options='{"json": true}'>
//     <div class="viz-mount"></div>            ← mounted into (falls back to the figure itself)
//     <figcaption>…</figcaption>
//   </figure>
// Figures still holding a .viz-placeholder are skeletons and are skipped.
for (const fig of document.querySelectorAll("figure.viz[data-viz]")) {
  if (fig.querySelector(".viz-placeholder")) continue;
  const id = fig.dataset.viz;
  const target = fig.querySelector(".viz-mount") ?? fig;
  let options = {};
  try {
    options = fig.dataset.options ? JSON.parse(fig.dataset.options) : {};
  } catch (e) {
    console.error(`data-options on "${id}" is not valid JSON`, e);
  }
  import(new URL(`../visualizations/${id}.js`, import.meta.url))
    .then((mod) => mod.mount(target, options))
    .catch((e) => {
      console.error(`Visualization "${id}" failed to load`, e);
      const p = document.createElement("p");
      p.className = "viz-error";
      p.textContent = "This interactive figure failed to load.";
      target.append(p);
    });
}
