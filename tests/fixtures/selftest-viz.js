// Harness self-test fixture: NOT a site visualization. Lets visualizations/test.html prove its
// diagnostics work. Open visualizations/test.html?viz=_selftest
//   options: { "leak": true }  → destroy() deliberately skips cleanup (diagnostics should flag it)
//            { "throw": true } → mount() throws (harness should report it without crashing)

export function mount(container, options = {}) {
  if (options.throw) throw new Error("selftest: mount() threw on purpose");

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-label", "Harness self-test: shows the container width and a moving dot");
  canvas.height = 120;
  container.append(canvas);
  const ctx = canvas.getContext("2d");

  let frame = 0;
  let rafId = 0;
  const draw = () => {
    const css = getComputedStyle(document.documentElement);
    canvas.width = container.clientWidth;
    ctx.fillStyle = css.getPropertyValue("--surface").trim();
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = css.getPropertyValue("--text").trim();
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillText(`selftest — container width ${container.clientWidth}px`, 12, 24);
    ctx.fillStyle = css.getPropertyValue("--accent").trim();
    ctx.beginPath();
    ctx.arc(20 + (frame % Math.max(1, canvas.width - 40)), 75, 10, 0, 2 * Math.PI);
    ctx.fill();
  };
  const loop = () => {
    frame += 2;
    draw();
    rafId = requestAnimationFrame(loop);
  };
  const onKey = () => { frame = 0; };
  const ro = new ResizeObserver(draw);

  window.addEventListener("keydown", onKey);
  ro.observe(container);
  loop();

  return {
    destroy() {
      if (options.leak) return;
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKey);
      ro.disconnect();
      canvas.remove();
    },
  };
}
