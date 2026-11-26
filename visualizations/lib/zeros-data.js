// Loads data/zeros.json (the first 10 000 non-trivial zeros, computed by tools/compute-zeros.mjs)
// once per page and shares it between visualizations. Not a visualization itself.

let promise = null;

/** Resolves to { zeros: number[] (imaginary parts, ascending), meta: {...} }. */
export function loadZeros() {
  promise ??= fetch(new URL("../../data/zeros.json", import.meta.url))
    .then((r) => {
      if (!r.ok) throw new Error(`data/zeros.json: HTTP ${r.status}`);
      return r.json();
    })
    .then((d) => ({ zeros: d.zeros, meta: d }))
    .catch((e) => {
      promise = null; // allow a retry on the next mount
      throw e;
    });
  return promise;
}

/** Index of the first entry > t in an ascending array (= how many entries are ≤ t). */
export function countUpTo(zeros, t) {
  let lo = 0, hi = zeros.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (zeros[mid] <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Index of the entry closest to t. */
export function nearestIndex(zeros, t) {
  const i = countUpTo(zeros, t);
  if (i === 0) return 0;
  if (i === zeros.length) return i - 1;
  return t - zeros[i - 1] <= zeros[i] - t ? i - 1 : i;
}
