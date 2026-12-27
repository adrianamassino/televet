/**
 * Order of the lists of vets. Practices that Televet puts forward (practices.featured_rank: 1 = first, 2 = second…)
 * come first, in that order; everyone else follows by soonest free time, and those with no free time come last.
 * The card of a practice put forward carries a visible "put forward" label, so the order shown stays honest.
 */
export type Ranked = { featured?: number | null; first?: number | null };

export function byFeaturedThenSoonest(a: Ranked, b: Ranked): number {
  const fa = a.featured ?? Infinity, fb = b.featured ?? Infinity;
  if (fa !== fb) return fa < fb ? -1 : 1;
  const ta = a.first ?? Infinity, tb = b.first ?? Infinity;
  return ta === tb ? 0 : ta < tb ? -1 : 1;
}
