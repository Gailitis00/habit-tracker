/** Latvian plural: 1, 21, 31… (but not 11) take the singular form. */
export function lvPlural(n, one, other) {
  return n % 10 === 1 && n % 100 !== 11 ? one : other;
}
