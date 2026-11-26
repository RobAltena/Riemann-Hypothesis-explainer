// Points on an elliptic curve y² = x³ + ax + b over the field with p elements, for the "version that's been
// proved" section of connections.html. Hasse's theorem (1933–36; the Riemann Hypothesis for these curves)
// says the count N_p, including the point at infinity, satisfies |N_p − (p + 1)| ≤ 2√p.
// Tested in tests/connections.test.mjs. Brute force: fine for p up to about 10^6.

/** N_p = 1 + #{(x, y) mod p : y² ≡ x³ + ax + b}, for an odd prime p. */
export function countPoints(a, b, p) {
  // how many y have y² ≡ r, for each residue r
  const squares = new Uint32Array(p);
  for (let y = 0; y < p; y++) squares[(y * y) % p]++;
  let n = 1; // the point at infinity
  for (let x = 0; x < p; x++) {
    const r = (((x * x % p) * x + a * x + b) % p + p) % p;
    n += squares[r];
  }
  return n;
}

/** a_p = p + 1 − N_p, the "error" that Hasse's bound controls: |a_p| ≤ 2√p. */
export const traceOfFrobenius = (a, b, p) => p + 1 - countPoints(a, b, p);
