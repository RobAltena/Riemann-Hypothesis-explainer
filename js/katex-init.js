// Renders all math on the page. Inline: \( … \)  Display: \[ … \]
//
// This is a classic (non-module) script on purpose, loaded with `defer` after KaTeX's auto-render,
// so math still renders when a page is opened straight from disk (file://). Browsers refuse to load
// ES modules from file://, so js/site.js and the interactive figures can't run there; in that case
// each figure gets a note explaining how to view it.
(function () {
  if (window.renderMathInElement) {
    window.renderMathInElement(document.body, {
      delimiters: [
        { left: "\\[", right: "\\]", display: true },
        { left: "\\(", right: "\\)", display: false },
      ],
      throwOnError: false,
    });
  }

  if (location.protocol === "file:") {
    var figures = document.querySelectorAll("figure.viz[data-viz]");
    for (var i = 0; i < figures.length; i++) {
      var fig = figures[i];
      if (fig.querySelector(".viz-placeholder")) continue;
      var note = document.createElement("p");
      note.className = "viz-error viz-file-note";
      note.textContent =
        "This interactive figure can't run when the page is opened directly from disk (browsers block " +
        "JavaScript modules on file:// pages). Run `node tools/serve.mjs` in the project folder and open " +
        "http://localhost:8000/ instead.";
      (fig.querySelector(".viz-mount") || fig).appendChild(note);
    }
  }
})();
