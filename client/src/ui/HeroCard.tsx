import { Box, Text, UnstyledButton } from '@mantine/core';
import type { ReactNode } from 'react';
import { formatEuros } from '../format';

export interface HeroChange { cents: number; pct: number | null; vsLabel: string }

interface Props {
  label: string;
  cents: number;
  change?: HeroChange | null;
  onClick?: () => void;
  children?: ReactNode;
}

const pctFmt = new Intl.NumberFormat('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function badgeText({ cents, pct, vsLabel }: HeroChange): string {
  const arrow = cents < 0 ? '▼' : '▲';
  const amount = cents > 0 ? `+${formatEuros(cents)}` : formatEuros(cents);
  const pctPart = pct === null ? '' : `${pctFmt.format(Math.abs(pct))}% · `;
  return `${arrow} ${pctPart}${amount} vs ${vsLabel}`;
}

const cardStyle = {
  display: 'block',
  width: '100%',
  textAlign: 'left' as const,
  background: 'var(--mm-hero)',
  color: '#fff',
  borderRadius: 'var(--mantine-radius-lg)',
  padding: 'var(--mantine-spacing-md)',
  boxShadow: '0 8px 24px rgba(91,92,240,.22)',
};

/** The one loud card: gradient background, big white figure. */
export function HeroCard({ label, cents, change, onClick, children }: Props) {
  const body = (
    <>
      <Text size="sm" style={{ color: 'rgba(255,255,255,.8)' }}>{label}</Text>
      <Text className="num" fw={700} style={{ fontSize: 30, letterSpacing: '-0.02em', color: '#fff' }}>
        {formatEuros(cents)}
      </Text>
      {change && (
        <Text span size="xs" fw={600} px={8} py={2}
          style={{ background: 'rgba(255,255,255,.2)', borderRadius: 999, color: '#fff', display: 'inline-block' }}>
          {badgeText(change)}
        </Text>
      )}
      {children}
    </>
  );
  return onClick
    ? <UnstyledButton aria-label={label} onClick={onClick} style={cardStyle}>{body}</UnstyledButton>
    : <Box style={cardStyle}>{body}</Box>;
}
