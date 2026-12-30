import { Box, Group, Text } from '@mantine/core';
import type { NetWorthPoint } from '../api';
import { HeroCard, type HeroChange } from './HeroCard';
import { Money } from './Money';
import { Sparkline } from './Sparkline';
import { SplitBar } from './SplitBar';

const monthName = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long' });

function netWorthChange(series: NetWorthPoint[]): HeroChange | null {
  if (series.length < 2) return null;
  const prev = series[series.length - 2];
  const last = series[series.length - 1];
  const cents = last.totalCents - prev.totalCents;
  const pct = prev.totalCents === 0 ? null : (cents / Math.abs(prev.totalCents)) * 100;
  return { cents, pct, vsLabel: monthName(prev.month) };
}

interface Props {
  /** At least one month. */
  series: NetWorthPoint[];
  /** Makes the whole card a link. */
  to?: string;
  /** The small trend line; off where a full chart sits right below. */
  trend?: boolean;
  /** See-through, where this is the page's main card. */
  glass?: boolean;
}

const TREND_MONTHS = 12;
const shortName = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'short' });

/** The last year as a line, with every second month named, counting back from the newest. */
function Trend({ series }: { series: NetWorthPoint[] }) {
  const year = series.slice(-TREND_MONTHS);
  const last = year.length - 1;
  return (
    <Box mt="xs">
      <Sparkline values={year.map((p) => p.totalCents)} />
      <div className="trend-months" data-testid="trend-months" aria-hidden="true">
        {year.map((p, i) => (last - i) % 2 === 0 && (
          // Under its point, without sticking out at either end.
          <span key={p.month} style={{ left: `${(i / last) * 100}%`, transform: `translateX(-${(i / last) * 100}%)` }}>{shortName(p.month)}</span>
        ))}
      </div>
    </Box>
  );
}

/** The net worth card, the same on Home and on the Net worth page. */
export function NetWorthHero({ series, to, trend = false, glass }: Props) {
  const last = series[series.length - 1];
  return (
    <HeroCard label="Net worth" cents={last.totalCents} change={netWorthChange(series)} to={to} glass={glass}>
      {trend && (series.length < 2
        ? <Text size="xs" mt="sm" c="dimmed">The trend appears once there's a second month.</Text>
        : <Trend series={series} />)}
      <SplitBar bankCents={last.bankCents} investmentsCents={last.investmentsCents} />
      <Group justify="space-between" gap="xl" mt="sm">
        <Box>
          <Text size="xs" c="dimmed">Bank accounts</Text>
          <Money cents={last.bankCents} size="lg" />
        </Box>
        <Box ta="right">
          <Text size="xs" c="dimmed">Investments</Text>
          <Money cents={last.investmentsCents} size="lg" />
        </Box>
      </Group>
    </HeroCard>
  );
}
