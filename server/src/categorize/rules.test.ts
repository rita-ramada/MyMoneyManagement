import { describe, expect, test } from 'vitest';
import type { RuleMatchType } from '@mmm/shared/src/types';
import { ruleMatcher } from './rules';

const rule = (matchType: RuleMatchType, merchantKey: string) => ({ matchType, merchantKey });
const find = (rules: ReturnType<typeof rule>[], key: string) => ruleMatcher(rules)(key);

describe('ruleMatcher', () => {
  const contains = rule('contains', 'MB WAY');
  const starts = rule('starts_with', 'TRF');

  test('contains matches anywhere, starts_with only at the start', () => {
    expect(find([contains], 'TRF. MB WAY DE ALGUEM')).toBe(contains);
    expect(find([starts], 'TRF. MB WAY DE ALGUEM')).toBe(starts);
    expect(find([starts], 'BANCO TRF')).toBeUndefined();
  });

  test('an exact rule wins over any pattern', () => {
    const exact = rule('exact', 'MB WAY X');
    expect(find([rule('contains', 'MB WAY X'), exact], 'MB WAY X')).toBe(exact);
    expect(find([exact], 'MB WAY X Y')).toBeUndefined();
  });

  test('then the longest text wins, whatever the order', () => {
    expect(find([starts, contains], 'TRF. MB WAY DE ALGUEM')).toBe(contains);
    expect(find([contains, starts], 'TRF. MB WAY DE ALGUEM')).toBe(contains);
  });

  test('on equal length starts_with wins', () => {
    const s = rule('starts_with', 'UBER');
    expect(find([rule('contains', 'UBER'), s], 'UBER TRIP')).toBe(s);
  });

  test('empty keys and empty texts never match', () => {
    expect(find([rule('exact', ''), rule('contains', '')], '')).toBeUndefined();
    expect(find([rule('contains', '')], 'SHOP')).toBeUndefined();
  });
});
