import type { Rule } from '@mmm/shared/src/types';

/**
 * Finds the rule for a merchant key: an exact (learned) rule first, then the longest matching text.
 * On equal length "starts with" wins, being the stricter of the two.
 */
export function ruleMatcher<R extends Pick<Rule, 'matchType' | 'merchantKey'>>(rules: R[]): (key: string) => R | undefined {
  const exact = new Map(rules.filter((r) => r.matchType === 'exact').map((r) => [r.merchantKey, r]));
  const patterns = rules
    .filter((r) => r.matchType !== 'exact' && r.merchantKey !== '')
    .sort((a, b) => b.merchantKey.length - a.merchantKey.length
      || Number(b.matchType === 'starts_with') - Number(a.matchType === 'starts_with'));
  return (key) => {
    if (key === '') return undefined;
    return exact.get(key) ?? patterns.find((r) => (
      r.matchType === 'starts_with' ? key.startsWith(r.merchantKey) : key.includes(r.merchantKey)
    ));
  };
}
