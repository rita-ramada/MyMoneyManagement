const RANKS = 6;
const place = (index: number) => Math.min(index, RANKS - 1) + 1;

/** Color by place, biggest first: apricot, then blues from dark to light. The sixth and later share the last. */
export const rankColor = (index: number): string => `var(--rank-${place(index)})`;

/** For an icon on top of that color. */
export const onRankColor = (index: number): string => `var(--rank-on-${place(index)})`;
