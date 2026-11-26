// von Mangoldt's explicit formula for Chebyshev's ψ(x), truncated to the first N pairs of zeros:
//
//   ψ₀(x) = x − Σ_ρ x^ρ/ρ − ln(2π) − ½ ln(1 − x⁻²)        (x > 1)
//
// ψ₀ is ψ with the value at each jump replaced by the midpoint. The sum runs over the non-trivial
// zeros ρ, taken in conjugate pairs ρ = ½ + iγ, ρ̄ = ½ − iγ (assuming they are on the critical line,
// which is true for every zero in data/zeros.json). For one pair:
//
//   x^ρ/ρ + x^ρ̄/ρ̄ = 2 Re(x^ρ/ρ) = 2√x · (½ cos(γ ln x) + γ sin(γ ln x)) / (¼ + γ²).
//
// The last term, −½ ln(1 − x⁻²) = Σ_{n≥1} x^(−2n)/(2n), is the same sum taken over the trivial zeros −2n.

const LN_2PI = Math.log(2 * Math.PI);

/** The part of the formula that doesn't involve the non-trivial zeros. */
export function psiSmooth(x) {
  return x - LN_2PI - 0.5 * Math.log(1 - 1 / (x * x));
}

/** Coefficients (γ, a, b) for each zero, so that a pair contributes 2√x (a cos(γL) + b sin(γL)), L = ln x. */
export function pairCoefficients(gammas) {
  return gammas.map((g) => {
    const d = 0.25 + g * g;
    return { g, a: 0.5 / d, b: g / d };
  });
}

/** Total contribution −Σ (x^ρ/ρ + x^ρ̄/ρ̄) of the first n pairs at x. */
export function zeroTerms(x, coeffs, n = coeffs.length) {
  const L = Math.log(x);
  let s = 0;
  for (let k = 0; k < n; k++) {
    const { g, a, b } = coeffs[k];
    const ph = g * L;
    s += a * Math.cos(ph) + b * Math.sin(ph);
  }
  return -2 * Math.sqrt(x) * s;
}

/** The explicit formula for ψ₀(x), truncated to the first n pairs of zeros. */
export function psiFromZeros(x, coeffs, n = coeffs.length) {
  return psiSmooth(x) + (n > 0 ? zeroTerms(x, coeffs, n) : 0);
}
