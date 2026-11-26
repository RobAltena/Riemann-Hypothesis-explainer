// Prime-number functions for the visualizations. All exact integer work is done with sieves, so
// results are exact up to MAX_SIEVE. Single-value functions cache their sieve and grow it on demand.
//
// Two "logarithmic integrals" are exported. Pages must say which one they plot:
//   li(x) = ∫₀ˣ dt / ln t   (principal value through t = 1). Used in the explicit formula and in
//          Riemann's R(x). li(2) ≈ 1.045.
//   Li(x) = li(x) − li(2) = ∫₂ˣ dt / ln t   (the "offset" integral). The usual form of Gauss's guess.
// The two differ by about 1.045, which is invisible on most plots but matters in readouts.

/** Largest n the sieves accept (memory: about n bytes for the prime sieve). */
export const MAX_SIEVE = 1e8;

const EULER_GAMMA = 0.5772156649015329;

function checkLimit(n, what) {
  if (!Number.isFinite(n) || n < 0) throw new RangeError(`${what}: expected a non-negative number, got ${n}`);
  if (n > MAX_SIEVE) throw new RangeError(`${what}: ${n} exceeds MAX_SIEVE (${MAX_SIEVE})`);
  return Math.floor(n);
}

// ---------------------------------------------------------------- sieves

/** Sieve of Eratosthenes: Uint8Array `isPrime` with isPrime[k] = 1 iff k is prime, for 0 ≤ k ≤ n. */
export function sieve(n) {
  n = checkLimit(n, "sieve");
  const isPrime = new Uint8Array(n + 1).fill(1);
  isPrime[0] = 0;
  if (n >= 1) isPrime[1] = 0;
  for (let p = 2; p * p <= n; p++) {
    if (!isPrime[p]) continue;
    for (let m = p * p; m <= n; m += p) isPrime[m] = 0;
  }
  return isPrime;
}

/** All primes ≤ n, ascending. */
export function primesUpTo(n) {
  const isPrime = sieve(n);
  const out = [];
  for (let k = 2; k < isPrime.length; k++) if (isPrime[k]) out.push(k);
  return out;
}

/** Uint32Array t with t[k] = π(k) for 0 ≤ k ≤ n. For drawing the prime staircase. */
export function primePiTable(n) {
  const isPrime = sieve(n);
  const t = new Uint32Array(isPrime.length);
  let count = 0;
  for (let k = 0; k < isPrime.length; k++) t[k] = count += isPrime[k];
  return t;
}

/** Int8Array mu with mu[k] = μ(k) for 0 ≤ k ≤ n (mu[0] = 0). Linear sieve. */
export function mobiusTable(n) {
  n = checkLimit(n, "mobiusTable");
  const mu = new Int8Array(n + 1);
  const composite = new Uint8Array(n + 1);
  const primes = [];
  if (n >= 1) mu[1] = 1;
  for (let i = 2; i <= n; i++) {
    if (!composite[i]) {
      primes.push(i);
      mu[i] = -1;
    }
    for (const p of primes) {
      const m = i * p;
      if (m > n) break;
      composite[m] = 1;
      if (i % p === 0) {
        mu[m] = 0;
        break;
      }
      mu[m] = -mu[i];
    }
  }
  return mu;
}

/** Int32Array M with M[k] = Mertens function M(k) = Σ_{j ≤ k} μ(j), for 0 ≤ k ≤ n. */
export function mertensTable(n) {
  const mu = mobiusTable(n);
  const M = new Int32Array(mu.length);
  let sum = 0;
  for (let k = 0; k < mu.length; k++) M[k] = sum += mu[k];
  return M;
}

/** Float64Array s with s[k] = σ(k), the sum of the divisors of k, for 1 ≤ k ≤ n (s[0] = 0). O(n log n). */
export function sigmaTable(n) {
  n = checkLimit(n, "sigmaTable");
  const s = new Float64Array(n + 1);
  for (let d = 1; d <= n; d++) for (let m = d; m <= n; m += d) s[m] += d;
  return s;
}

// ---------------------------------------------------------------- single values

/** Prime factorisation of a positive integer as [[p, e], …], ascending. Trial division. */
export function factorize(n) {
  if (!Number.isSafeInteger(n) || n < 1) throw new RangeError(`factorize: expected a positive safe integer, got ${n}`);
  const out = [];
  for (let p = 2; p * p <= n; p += p === 2 ? 1 : 2) {
    if (n % p) continue;
    let e = 0;
    while (n % p === 0) {
      n /= p;
      e++;
    }
    out.push([p, e]);
  }
  if (n > 1) out.push([n, 1]);
  return out;
}

/** Primality of a single safe integer by trial division (use sieve() for many numbers). */
export function isPrime(n) {
  if (!Number.isSafeInteger(n) || n < 2) return false;
  const f = factorize(n);
  return f.length === 1 && f[0][1] === 1;
}

/** Möbius μ(n): 0 if n has a squared prime factor, else (−1)^(number of prime factors). */
export function mobius(n) {
  const f = factorize(n);
  return f.some(([, e]) => e > 1) ? 0 : f.length % 2 ? -1 : 1;
}

/** σ(n), the sum of the positive divisors of n. */
export function sigma(n) {
  return factorize(n).reduce((acc, [p, e]) => acc * ((p ** (e + 1) - 1) / (p - 1)), 1);
}

/** von Mangoldt Λ(n): ln p if n = p^k (k ≥ 1), else 0. */
export function vonMangoldt(n) {
  const f = factorize(n);
  return f.length === 1 ? Math.log(f[0][0]) : 0;
}

let cachedPi = new Uint32Array([0, 0, 1]);
/** π(x): the number of primes ≤ x, for real x ≥ 0. Exact; grows a cached table as needed. */
export function primePi(x) {
  const n = checkLimit(x, "primePi");
  if (n >= cachedPi.length) cachedPi = primePiTable(Math.max(n, 2 * cachedPi.length));
  return cachedPi[n];
}

let cachedMertens = new Int32Array([0, 1]);
/** Mertens function M(x) = Σ_{n ≤ x} μ(n). Exact; grows a cached table as needed. */
export function mertens(x) {
  const n = checkLimit(x, "mertens");
  if (n >= cachedMertens.length) cachedMertens = mertensTable(Math.max(n, 2 * cachedMertens.length));
  return cachedMertens[n];
}

/** Chebyshev ψ(x) = Σ_{n ≤ x} Λ(n) = Σ_{p^k ≤ x} ln p. */
export function chebyshevPsi(x) {
  if (x < 2) return 0;
  let total = 0;
  for (const p of primesUpTo(x)) {
    const lp = Math.log(p);
    for (let pk = p; pk <= x; pk *= p) total += lp;
  }
  return total;
}

// ---------------------------------------------------------------- logarithmic integral

/**
 * Exponential integral Ei(y) for real y ≠ 0, by the series Ei(y) = γ + ln|y| + Σ yⁿ/(n·n!).
 * For y > 0 every term is positive, so the sum is accurate to ~1e−15 relative. For y < −20 the
 * alternating series loses accuracy; that range (li of x < 2e−9) isn't used on the site.
 */
function ei(y) {
  let term = 1;
  let sum = 0;
  for (let n = 1; n < 1000; n++) {
    term *= y / n; // yⁿ / n!
    const add = term / n;
    sum += add;
    if (Math.abs(add) < 1e-17 * Math.abs(sum)) break;
  }
  return EULER_GAMMA + Math.log(Math.abs(y)) + sum;
}

/** li(x) = ∫₀ˣ dt/ln t (principal value) for x > 0, x ≠ 1. li(1) = −∞. */
export function li(x) {
  if (!(x > 0)) throw new RangeError(`li: expected x > 0, got ${x}`);
  if (x === 1) return -Infinity;
  return ei(Math.log(x));
}

const LI2 = ei(Math.LN2);
/** Offset logarithmic integral Li(x) = li(x) − li(2) = ∫₂ˣ dt/ln t. */
export const Li = (x) => li(x) - LI2;
