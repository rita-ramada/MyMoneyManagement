import type { SpendingSummary } from '@mmm/shared/src/types';

const MAX_PARTS = 6;
/** The smallest slice drawn, as a part of the circle; the list has the exact figures. */
export const MIN_ARC = 0.04;

export interface RingPart {
  key: string;
  /** Null for uncategorized, and for the rest. */
  categoryId: number | null;
  name: string;
  cents: number;
  /** Null for the rest: it can hold other categories each month, so there is nothing to compare. */
  prevCents: number | null;
  /** 0 to 1, of everything in the ring; 0 for a category without net spending. */
  share: number;
  isRest: boolean;
}

type Categories = SpendingSummary['byCategory'];

/** Every category, as the ring divides them: those with a slice of their own, those in "Everything else", and those not in it. */
function divide(byCategory: Categories): { main: RingPart[]; rest: RingPart[]; other: RingPart[] } {
  const total = byCategory.reduce((s, c) => s + Math.max(0, c.cents), 0);
  const all: RingPart[] = [...byCategory].sort((a, b) => b.cents - a.cents)
    .map((c) => ({ ...c, key: String(c.categoryId ?? 'none'), share: c.cents > 0 ? c.cents / total : 0, isRest: false }));
  const spent = all.filter((c) => c.cents > 0);
  const own = spent.length > MAX_PARTS ? MAX_PARTS - 1 : spent.length;
  return { main: spent.slice(0, own), rest: spent.slice(own), other: all.slice(spent.length) };
}

const sumOf = (parts: RingPart[], key: 'cents' | 'share') => parts.reduce((s, p) => s + p[key], 0);

/** The biggest categories, and one part for all the others when there are more than six. */
export function ringParts(byCategory: Categories): RingPart[] {
  const { main, rest } = divide(byCategory);
  if (rest.length === 0) return main;
  return [...main, { key: 'rest', categoryId: null, name: 'Everything else', cents: sumOf(rest, 'cents'), prevCents: null, share: sumOf(rest, 'share'), isRest: true }];
}

/**
 * Every category for a list beside the ring. `other` has those without net spending: refunded ones, and, once the
 * month is `finished`, those with spending only in the month before.
 */
export function listGroups(byCategory: Categories, finished: boolean) {
  const { main, rest, other } = divide(byCategory);
  return { main, rest, restShare: sumOf(rest, 'share'), other: other.filter((c) => finished || c.cents !== 0) };
}

/** Not compared: a month that isn't over, or one after a month without spending (all would be "new"). */
export const isComparable = (r: Pick<SpendingSummary, 'month' | 'byCategory'>, current: string): boolean =>
  r.month < current && r.byCategory.some((c) => c.prevCents > 0);

/** Where each slice starts and ends, as parts of the circle. Small ones are widened, at the others' cost. */
export function ringArcs(shares: number[]): { start: number; end: number }[] {
  const small = new Set<number>();
  let scale = 1;
  // Shrinking the big ones can push another one under the minimum, so go on until none is.
  for (;;) {
    const big = shares.filter((_, i) => !small.has(i)).reduce((s, x) => s + x, 0);
    scale = big > 0 ? (1 - small.size * MIN_ARC) / big : 1;
    const more = shares.flatMap((s, i) => (!small.has(i) && s * scale < MIN_ARC ? [i] : []));
    if (more.length === 0) break;
    more.forEach((i) => small.add(i));
  }
  let at = 0;
  return shares.map((s, i) => {
    const start = at;
    at += small.has(i) ? MIN_ARC : s * scale;
    return { start, end: at };
  });
}

export function shareLabel(share: number): string {
  const pct = Math.round(share * 100);
  return pct === 0 ? '<1%' : `${pct}%`;
}
