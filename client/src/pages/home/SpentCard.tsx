import type { SpendingSummary } from '@mmm/shared/src/types';
import { Anchor, Box, Button, Card, Group, Skeleton, Text } from '@mantine/core';
import { useState } from 'react';
import { formatEuros, shiftMonth } from '../../format';
import { BigMoney } from '../../ui/BigMoney';
import { longMonth } from '../../ui/charts';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorText } from '../../ui/ErrorText';
import { Money } from '../../ui/Money';
import { MonthStrip } from '../../ui/MonthStrip';

const STRIP = 4;
const pctFmt = new Intl.NumberFormat('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const monthName = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long' });

/** The sentence under the amount. A month that isn't over is not compared: it would always look good. */
function against(r: SpendingSummary, current: string): { text: string; color?: string } | null {
  const now = r.totalExpenseCents;
  const before = r.last12[r.last12.length - 2]?.expenseCents ?? 0;
  const name = monthName(shiftMonth(r.month, -1));
  if (r.month >= current) return { text: before > 0 ? `so far; ${name} ended at ${formatEuros(before)}` : 'so far', color: 'dimmed' };
  if (before <= 0) return null;
  if (now === before) return { text: `the same as ${name}` };
  const pct = pctFmt.format((Math.abs(now - before) / before) * 100);
  if (pct === pctFmt.format(0)) return { text: `about the same as ${name}` };
  return now < before ? { text: `▼ ${pct}% less than ${name}`, color: 'var(--mm-pos)' } : { text: `▲ ${pct}% more than ${name}` };
}

function Figure({ label, cents }: { label: string; cents: number }) {
  return (
    <Box>
      <Text size="xs" c="dimmed">{label}</Text>
      <Money cents={cents} size="lg" />
    </Box>
  );
}

interface Props {
  /** The month chosen; while it loads, `report` is still the one before. */
  month: string;
  current: string;
  report?: SpendingSummary;
  error: unknown;
  onMonth: (month: string) => void;
  /** Of the newest transaction, to offer when the chosen month is empty. */
  latestMonth?: string;
}

export function SpentCard({ month, current, report: r, error, onMonth, latestMonth }: Props) {
  // The strip only moves when the chosen month isn't in it.
  const endingAt = (end: string) => month > shiftMonth(end, -STRIP) && month <= end;
  const [last, setLast] = useState(current);
  if (!endingAt(last)) setLast(endingAt(current) ? current : month);
  const months = Array.from({ length: STRIP }, (_, i) => shiftMonth(last, i + 1 - STRIP));
  const isEmpty = r && r.totalExpenseCents === 0 && r.totalIncomeCents === 0 && r.investedCents === 0;
  const sentence = r && against(r, current);
  const sameYear = r?.month.slice(0, 4) === current.slice(0, 4);

  return (
    <Card className="home-spent">
      <div className="spent">
        <div className="spent-main">
          <ErrorText error={error} retry />
          {!r && !error && <Skeleton height={130} />}
          {r && isEmpty && (
            <EmptyState
              message={`No transactions in ${longMonth(r.month)} yet.`}
              action={latestMonth && latestMonth !== r.month && (
                <Button variant="default" size="xs" onClick={() => onMonth(latestMonth)}>{`Show ${longMonth(latestMonth)} instead`}</Button>
              )}
            />
          )}
          {r && !isEmpty && (
            <>
              <Text size="sm" c="dimmed">You spent in {sameYear ? monthName(r.month) : longMonth(r.month)}</Text>
              <BigMoney cents={r.totalExpenseCents} />
              {sentence && <Text size="sm" fw={500} mt={6} c={sentence.color}>{sentence.text}</Text>}
            </>
          )}
        </div>
        <div className="spent-side">
          <MonthStrip months={months} value={month} onChange={onMonth} />
          {last !== current && (
            <Anchor component="button" type="button" size="xs" onClick={() => onMonth(current)}>{`← Back to ${longMonth(current)}`}</Anchor>
          )}
          {r && !isEmpty && (
            <Group gap="xl">
              <Figure label="Income" cents={r.totalIncomeCents} />
              <Figure label="Invested" cents={r.investedCents} />
            </Group>
          )}
        </div>
      </div>
    </Card>
  );
}
