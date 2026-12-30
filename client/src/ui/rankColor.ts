const RANKS = 6;

/** Color by place, biggest first: apricot, then blues from dark to light. The sixth and later share the last. */
export function rankColor(index: number): string {
  return `var(--rank-${Math.min(index, RANKS - 1) + 1})`;
}
