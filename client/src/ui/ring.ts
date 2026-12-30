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
  /** 0 to 1, of everything in the ring. */
  share: number;
  isRest: boolean;
}

/** The biggest categories, and one part for all the others when there are more than six. */
export function ringParts(byCategory: SpendingSummary['byCategory']): RingPart[] {
  const spent = byCategory.filter((c) => c.cents > 0).sort((a, b) => b.cents - a.cents);
  const total = spent.reduce((s, c) => s + c.cents, 0);
  const own = spent.length > MAX_PARTS ? spent.slice(0, MAX_PARTS - 1) : spent;
  const parts: RingPart[] = own.map((c) => ({ ...c, key: String(c.categoryId ?? 'none'), share: c.cents / total, isRest: false }));
  if (own.length < spent.length) {
    const cents = spent.slice(own.length).reduce((s, c) => s + c.cents, 0);
    parts.push({ key: 'rest', categoryId: null, name: 'Everything else', cents, prevCents: null, share: cents / total, isRest: true });
  }
  return parts;
}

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
