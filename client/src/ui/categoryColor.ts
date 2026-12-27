import { CATEGORY_PALETTE, NEUTRAL } from './theme';

/** Stable color per category id, so a category looks the same on every page. */
export function categoryColor(categoryId: number | null): string {
  if (categoryId === null) return NEUTRAL;
  const n = CATEGORY_PALETTE.length;
  return CATEGORY_PALETTE[(((categoryId - 1) % n) + n) % n];
}
