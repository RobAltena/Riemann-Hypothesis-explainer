// Shared page behaviour. Loaded on every page as a module (runs after the deferred KaTeX scripts).

// Render all math on the page. Inline: \( … \)  Display: \[ … \]
if (window.renderMathInElement) {
  window.renderMathInElement(document.body, {
    delimiters: [
      { left: "\\[", right: "\\]", display: true },
      { left: "\\(", right: "\\)", display: false },
    ],
    throwOnError: false,
  });
}
