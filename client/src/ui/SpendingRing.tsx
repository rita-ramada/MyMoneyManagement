import { Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { CategoryIcon } from './CategoryIcon';
import { deltaLabel } from './deltaLabel';
import { Money } from './Money';
import { rankColor } from './rankColor';
import { ringArcs, shareLabel, type RingPart } from './ring';

const R = 150;
const STROKE = 36;
const GAP = 4;
const SIZE = 2 * R + STROKE;
const LENGTH = 2 * Math.PI * R;
/** Room for an icon on the slice. */
const ICON_SHARE = 0.08;

/** The month's spending as a ring. Decorative: RingList has the same figures. */
export function SpendingRing({ parts, children }: { parts: RingPart[]; children: ReactNode }) {
  const arcs = ringArcs(parts.map((p) => p.share));
  const mid = SIZE / 2;
  return (
    <div className="ring" data-testid="ring" aria-hidden="true">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width="100%" height="100%">
        <g transform={`rotate(-90 ${mid} ${mid})`} fill="none" strokeWidth={STROKE} strokeLinecap="round">
          {parts.map((p, i) => {
            if (parts.length === 1) return <circle key={p.key} cx={mid} cy={mid} r={R} stroke={rankColor(i)} />;
            // The round ends stick out by half the stroke on each side.
            const { start, end } = arcs[i];
            const dash = Math.max((end - start) * LENGTH - STROKE - GAP, 0.5);
            const from = ((start + end) / 2) * LENGTH - dash / 2;
            return <circle key={p.key} cx={mid} cy={mid} r={R} stroke={rankColor(i)} strokeDasharray={`${dash} ${LENGTH}`} strokeDashoffset={-from} />;
          })}
        </g>
      </svg>
      {parts.map((p, i) => {
        if (p.share < ICON_SHARE) return null;
        const angle = (arcs[i].start + arcs[i].end) * Math.PI - Math.PI / 2;
        const at = (offset: number) => `${((mid + R * offset) / SIZE) * 100}%`;
        return (
          <span key={p.key} className="ring-icon" style={{ left: at(Math.cos(angle)), top: at(Math.sin(angle)) }}>
            <CategoryIcon categoryId={p.categoryId} rest={p.isRest} rank={i} size={34} />
          </span>
        );
      })}
      <div className="ring-centre">{children}</div>
    </div>
  );
}

function detail(p: RingPart, showChange: boolean): string {
  if (p.cents < 0) return 'refunded';
  const change = showChange && p.prevCents !== null ? deltaLabel(p.cents, p.prevCents) : null;
  return [p.cents > 0 && shareLabel(p.share), change].filter(Boolean).join(' · ');
}

interface ListProps {
  parts: RingPart[];
  showChange: boolean;
  label?: string;
  /** Place in the ring of the first row, for its color; null when the rows aren't in the ring. */
  firstRank?: number | null;
}

/** Categories with the exact figures. */
export function RingList({ parts, showChange, label = 'Spending by category', firstRank = 0 }: ListProps) {
  return (
    <ul className="ring-list" aria-label={label}>
      {parts.map((p, i) => (
        <li key={p.key}>
          <CategoryIcon categoryId={p.categoryId} rest={p.isRest} rank={firstRank === null ? undefined : firstRank + i} size={40} />
          <div className="ring-list-name">
            <Text size="sm" fw={500} truncate title={p.name}>{p.name}</Text>
            <Text size="xs" c="dimmed">{detail(p, showChange)}</Text>
          </div>
          <Money cents={p.cents} />
        </li>
      ))}
    </ul>
  );
}
