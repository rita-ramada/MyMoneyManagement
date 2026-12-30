import { Card, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { formatEuros } from '../format';
import { BigMoney } from './BigMoney';

export interface HeroChange { cents: number; pct: number | null; vsLabel: string }

interface Props {
  label: string;
  cents: number;
  change?: HeroChange | null;
  /** Makes the whole card a link. */
  to?: string;
  /** See-through: at most one main card per page. */
  glass?: boolean;
  children?: ReactNode;
}

const pctFmt = new Intl.NumberFormat('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function badgeText({ cents, pct, vsLabel }: HeroChange): string {
  const arrow = cents < 0 ? '▼' : '▲';
  const amount = cents > 0 ? `+${formatEuros(cents)}` : formatEuros(cents);
  const pctPart = pct === null ? '' : `${pctFmt.format(Math.abs(pct))}% · `;
  return `${arrow} ${pctPart}${amount} vs ${vsLabel}`;
}

/** The card with the page's headline figure. */
export function HeroCard({ label, cents, change, to, glass, children }: Props) {
  const body = (
    <>
      <Text size="sm" c="dimmed">{label}</Text>
      <BigMoney cents={cents} />
      {change && (
        <Text size="sm" fw={500} mt={6} c={change.cents < 0 ? 'var(--mm-neg)' : 'var(--mm-pos)'}>{badgeText(change)}</Text>
      )}
      {children}
    </>
  );
  return to
    ? <Card component={Link} to={to} className="card-link">{body}</Card>
    : <Card className={glass ? 'glass' : undefined}>{body}</Card>;
}
