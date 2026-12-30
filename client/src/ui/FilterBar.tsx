import type { ReactNode } from 'react';

/** One slim see-through row of pills. Each filter says what it holds, so it has no label above, only an aria-label. */
export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="filter-bar glass" role="group" aria-label="Filters">{children}</div>;
}
