import { describe, expect, test } from 'vitest';
import { formatEuros, parsePastedNumber } from './format';

const norm = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

describe('formatEuros', () => {
  test('formats cents as pt-PT euros', () => {
    expect(norm(formatEuros(-123456))).toContain('1234,56');
    expect(norm(formatEuros(-123456))).toContain('€');
    expect(norm(formatEuros(-123456))).toMatch(/^-/);
  });
});

describe('parsePastedNumber', () => {
  test.each([
    ['12,30', 12.3], ['12.30', 12.3], ['12', 12], [' 1234,5 ', 1234.5], ['-3,10', -3.1],
    ['1.234,50 €', 1234.5], ['1 234,50', 1234.5], ['1.234', 1234], ['1.234.567,8', 1234567.8],
  ])('%s → %d', (input, n) => expect(parsePastedNumber(input, 2)).toBe(n));

  test.each(['x', '', '12,345', '1,2,3', '1,234.50'])('%s → null', (input) => expect(parsePastedNumber(input, 2)).toBeNull());
});
