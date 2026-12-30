import { describe, expect, test } from 'vitest';
import { MIN_ARC, ringArcs, ringParts, shareLabel } from './ring';

const cats = (...cents: number[]) => cents.map((c, i) => ({ categoryId: i + 1, name: `Cat ${i + 1}`, cents: c, prevCents: 100 }));

describe('ringParts', () => {
  test('up to six categories each have their own part', () => {
    expect(ringParts(cats(60, 50, 40, 30, 20, 10)).map((p) => p.name)).toEqual(['Cat 1', 'Cat 2', 'Cat 3', 'Cat 4', 'Cat 5', 'Cat 6']);
  });

  test('from seven on, all but the five biggest become "Everything else"', () => {
    const parts = ringParts(cats(60, 50, 40, 30, 20, 10, 5));
    expect(parts).toHaveLength(6);
    expect(parts[5]).toMatchObject({ key: 'rest', name: 'Everything else', categoryId: null, cents: 15, prevCents: null, isRest: true });
  });

  test('biggest first, without categories that have nothing or a net refund', () => {
    expect(ringParts(cats(0, 10, -5, 30)).map((p) => p.cents)).toEqual([30, 10]);
    expect(ringParts(cats(0, -5))).toEqual([]);
  });

  test('uncategorized is a category like the others', () => {
    const [part] = ringParts([{ categoryId: null, name: 'Uncategorized', cents: 10, prevCents: 0 }]);
    expect(part).toMatchObject({ name: 'Uncategorized', categoryId: null, prevCents: 0, isRest: false, share: 1 });
  });

  test('the shares add up to the whole', () => {
    expect(ringParts(cats(61, 50, 43, 30, 21, 10, 5, 3)).reduce((s, p) => s + p.share, 0)).toBeCloseTo(1, 10);
  });
});

describe('ringArcs', () => {
  test('one share is the whole circle, none is nothing', () => {
    expect(ringArcs([1])).toEqual([{ start: 0, end: 1 }]);
    expect(ringArcs([])).toEqual([]);
  });

  test.each([[[0.97, 0.02, 0.01]], [[0.9, 0.041, 0.03, 0.01, 0.01, 0.009]], [[0.5, 0.3, 0.2]]])('%j: every arc can be seen and they fill the circle', (shares) => {
    const arcs = ringArcs(shares);
    for (const a of arcs) expect(a.end - a.start).toBeGreaterThanOrEqual(MIN_ARC - 1e-9);
    expect(arcs[0].start).toBe(0);
    arcs.slice(1).forEach((a, i) => expect(a.start).toBe(arcs[i].end));
    expect(arcs[arcs.length - 1].end).toBeCloseTo(1, 10);
  });

  test('big shares keep their size when nothing is too small', () => {
    expect(ringArcs([0.5, 0.3, 0.2]).map((a) => a.end)).toEqual([0.5, 0.8, 1]);
  });
});

test.each([[0.373, '37%'], [0.002, '<1%'], [0.005, '1%'], [1, '100%']])('shareLabel(%d) is %s', (share, label) => {
  expect(shareLabel(share)).toBe(label);
});
