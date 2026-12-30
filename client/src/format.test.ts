import { describe, expect, test } from 'vitest';
import { formatEuros, formatPct, parseNumber, shiftMonth } from './format';

const norm = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

describe('formatEuros', () => {
  test('formats cents as pt-PT euros', () => {
    expect(norm(formatEuros(-123456))).toContain('1234,56');
    expect(norm(formatEuros(-123456))).toContain('€');
    expect(norm(formatEuros(-123456))).toMatch(/^-/);
  });
});

describe('parseNumber', () => {
  const euros = { decimals: 2, grouping: true };
  test.each([
    ['12,30', 12.3], ['12.30', 12.3], ['12', 12], ['12,', 12], [' 1234,5 ', 1234.5], ['-3,10', -3.1], ['0,07', 0.07],
    ['1.234,50 €', 1234.5], ['1 234,50', 1234.5], ['1,234.50', 1234.5], ['1.234', 1234], ['1.234.567,8', 1234567.8],
  ])('%s → %d', (input, n) => expect(parseNumber(input, euros)).toBe(n));

  test.each(['x', '', '-', '12,345', '1,2,3', '0.500', '1.23,4', '12.34.567'])('%s → null', (input) => (
    expect(parseNumber(input, euros)).toBeNull()));

  test('without grouping a dot is always the decimal point', () => {
    const percent = { decimals: 3, grouping: false };
    expect(parseNumber('2.125', percent)).toBe(2.125);
    expect(parseNumber('0.050 %', percent)).toBe(0.05);
    expect(parseNumber('1.234,5', percent)).toBeNull();
  });
});

test('formatPct has one decimal, with a comma', () => {
  expect(formatPct(8.94)).toBe('8,9');
  expect(formatPct(5)).toBe('5,0');
});

test.each([['2026-11', -1, '2026-10'], ['2027-01', -1, '2026-12'], ['2026-12', 1, '2027-01'], ['2026-02', -3, '2025-11'], ['1000-02', -4, '0999-10']])('shiftMonth(%s, %i) is %s', (month, by, result) => {
  expect(shiftMonth(month, by)).toBe(result);
});
