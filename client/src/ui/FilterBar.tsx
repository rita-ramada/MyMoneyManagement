import type { ReactNode } from 'react';

interface Props {
  /** Fills the row, for a bar with a search field that takes the space left. Otherwise only as wide as its pills. */
  wide?: boolean;
  children: ReactNode;
}

/** One slim see-through row of pills. Each filter says what it holds, so it has no label above, only an aria-label. */
export function FilterBar({ wide, children }: Props) {
  return <div className="filter-bar glass" role="group" aria-label="Filters" style={wide ? { width: 'auto' } : undefined}>{children}</div>;
}
