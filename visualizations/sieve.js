// Sieve of Eratosthenes, step by step. Illustrates: primes are what's left after every multiple of a
// smaller prime has been crossed out, and the process can stop once p² passes the end of the grid.
//
// options: { max: 100 }  (largest number shown; 10 per row)

const SVG = "http://www.w3.org/2000/svg";

export function mount(container, options = {}) {
  const N = Math.max(10, Math.min(400, Math.floor(options.max ?? 100)));
  const cols = 10;
  const rows = Math.ceil(N / cols);
  const cell = 36;

  // ---- state
  // crossedBy[n] = the prime whose multiples crossed n out (0 = not crossed)
  const crossedBy = new Uint16Array(N + 1);
  const isPrime = new Uint8Array(N + 1);
  let current = 0; // prime handled in the latest step
  let done = false;

  // ---- DOM
  const controls = document.createElement("div");
  controls.className = "viz-controls";
  const stepBtn = button("Next step");
  const finishBtn = button("Finish");
  const resetBtn = button("Reset");
  controls.append(stepBtn, finishBtn, resetBtn);

  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", `0 0 ${cols * cell} ${rows * cell}`);
  svg.setAttribute("role", "img");
  svg.style.width = "100%";
  svg.style.maxWidth = `${cols * cell * 1.4}px`;
  svg.style.height = "auto";

  const cells = [];
  for (let n = 1; n <= N; n++) {
    const g = document.createElementNS(SVG, "g");
    const x = ((n - 1) % cols) * cell;
    const y = Math.floor((n - 1) / cols) * cell;
    const rect = document.createElementNS(SVG, "rect");
    Object.entries({ x: x + 2, y: y + 2, width: cell - 4, height: cell - 4, rx: 4 }).forEach(([k, v]) => rect.setAttribute(k, v));
    const strike = document.createElementNS(SVG, "line");
    Object.entries({ x1: x + 8, y1: y + cell - 8, x2: x + cell - 8, y2: y + 8 }).forEach(([k, v]) => strike.setAttribute(k, v));
    strike.style.strokeWidth = "1.5";
    const text = document.createElementNS(SVG, "text");
    Object.entries({ x: x + cell / 2, y: y + cell / 2 + 5, "text-anchor": "middle" }).forEach(([k, v]) => text.setAttribute(k, v));
    text.style.font = "14px system-ui, sans-serif";
    text.textContent = n;
    g.append(rect, strike, text);
    svg.append(g);
    cells[n] = { rect, strike, text };
  }

  const status = document.createElement("p");
  status.className = "viz-readout";
  status.setAttribute("aria-live", "polite");
  const counts = document.createElement("p");
  counts.className = "viz-readout";

  const legend = document.createElement("div");
  legend.className = "viz-legend";
  legend.append(
    legendItem("var(--series-1)", 0.22, "confirmed prime"),
    legendItem("var(--series-2)", 0.3, "crossed out in this step"),
    legendItem("none", 0, "crossed out earlier (struck through)"),
  );

  container.append(controls, svg, legend, status, counts);

  // ---- logic
  function nextPrime() {
    for (let n = Math.max(2, current + 1); n <= N; n++) if (!crossedBy[n] && !isPrime[n]) return n;
    return 0;
  }

  function step() {
    if (done) return;
    const p = nextPrime();
    if (!p || p * p > N) {
      // Everything left must be prime: any composite ≤ N has a prime factor ≤ √N, already used.
      for (let n = 2; n <= N; n++) if (!crossedBy[n]) isPrime[n] = 1;
      done = true;
      current = 0;
      status.textContent = p
        ? `Next uncrossed number is ${p}, and ${p}² = ${p * p} is bigger than ${N}. Any composite number up to ${N} ` +
          `has a prime factor no bigger than √${N} ≈ ${Math.sqrt(N).toFixed(1)}, so it has already been crossed out: every number left is prime.`
        : "Every number left is prime.";
    } else {
      isPrime[p] = 1;
      current = p;
      let crossed = 0;
      for (let m = p * p; m <= N; m += p) {
        if (!crossedBy[m]) {
          crossedBy[m] = p;
          crossed++;
        }
      }
      status.textContent =
        `${p} is prime (nothing smaller divides it). Crossing out its multiples from ${p}² = ${p * p}: ` +
        `${crossed} new number${crossed === 1 ? "" : "s"} crossed out. Smaller multiples like ${2 * p} were already gone.`;
    }
    render();
  }

  function reset() {
    crossedBy.fill(0);
    isPrime.fill(0);
    current = 0;
    done = false;
    status.textContent = `Start with the numbers 2 to ${N}. 1 is not prime: it has only one divisor.`;
    render();
  }

  function render() {
    let primes = 0;
    let unmarked = 0;
    for (let n = 1; n <= N; n++) {
      const { rect, strike, text } = cells[n];
      const crossed = crossedBy[n] > 0;
      const justCrossed = crossed && crossedBy[n] === current;
      rect.style.fill = isPrime[n] ? "var(--series-1)" : justCrossed ? "var(--series-2)" : "transparent";
      rect.style.fillOpacity = isPrime[n] ? "0.22" : justCrossed ? "0.3" : "1";
      rect.style.stroke = n === current ? "var(--series-1)" : "var(--border)";
      rect.style.strokeWidth = n === current ? "2.5" : "1";
      strike.style.stroke = crossed ? "var(--muted)" : "transparent";
      text.style.fill = crossed || n === 1 ? "var(--muted)" : "var(--text)";
      text.style.fontWeight = isPrime[n] ? "700" : "400";
      if (isPrime[n]) primes++;
      if (n >= 2 && !crossed) unmarked++;
    }
    counts.textContent = `Primes confirmed: ${primes} · Numbers from 2 to ${N} not crossed out: ${unmarked}`;
    svg.setAttribute("aria-label", `Numbers 1 to ${N}. ${counts.textContent}.`);
    stepBtn.disabled = finishBtn.disabled = done;
  }

  const onStep = () => step();
  const onFinish = () => { while (!done) step(); };
  stepBtn.addEventListener("click", onStep);
  finishBtn.addEventListener("click", onFinish);
  resetBtn.addEventListener("click", reset);
  reset();

  return {
    destroy() {
      container.replaceChildren(); // buttons (and their listeners) go with the DOM
    },
  };
}

function button(label) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  return b;
}

function legendItem(fill, opacity, label) {
  const span = document.createElement("span");
  const key = document.createElement("span");
  key.style.cssText = `display:inline-block;width:0.9rem;height:0.9rem;margin-right:0.4rem;vertical-align:-0.1rem;border:1px solid var(--border);border-radius:3px;`;
  if (fill !== "none") {
    key.style.background = fill;
    key.style.opacity = String(Math.min(1, opacity * 2.5));
  } else {
    key.style.background = "linear-gradient(to top right, transparent 45%, var(--muted) 45% 55%, transparent 55%)";
  }
  span.append(key, document.createTextNode(label));
  return span;
}
