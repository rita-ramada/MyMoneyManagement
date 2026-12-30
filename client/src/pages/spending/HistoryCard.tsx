import type { SpendingSummary } from '@mmm/shared/src/types';
import { Card, Group, Text } from '@mantine/core';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatEuros } from '../../format';
import { CardTitle } from '../../ui/CardTitle';
import { euroTick, legendText, longMonth, shortMonth, SingleMonthBars, tooltipStyle, TrendChart } from '../../ui/charts';
import { EmptyState } from '../../ui/EmptyState';

type MonthTotals = SpendingSummary['last12'][number];
const hasData = (p: MonthTotals) => p.incomeCents !== 0 || p.expenseCents !== 0;

/** Drops the empty months before the first one with data; gaps after it stay. */
export function sinceFirstData(points: MonthTotals[]): MonthTotals[] {
  const first = points.findIndex(hasData);
  return first === -1 ? [] : points.slice(first);
}

/** The month pointed at, with its net, which has no bar. Recharts passes the props. */
export function MonthTooltip({ active, payload }: { active?: boolean; payload?: { payload: MonthTotals }[] }) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  return (
    <div data-testid="month-tooltip" style={{ ...tooltipStyle, padding: '8px 12px' }}>
      <Text size="sm" fw={500}>{longMonth(p.month)}</Text>
      {([['Income', p.incomeCents], ['Expenses', p.expenseCents], ['Net', p.netCents]] as const).map(([label, cents]) => (
        <Group key={label} justify="space-between" gap="lg"><Text size="sm">{label}</Text><Text size="sm" className="num">{formatEuros(cents)}</Text></Group>
      ))}
    </div>
  );
}

export function HistoryCard({ report: r }: { report: SpendingSummary }) {
  const data = sinceFirstData(r.last12);
  const active = data.filter(hasData);
  return (
    <Card>
      <Group justify="space-between" mb="sm">
        <CardTitle flush>Income vs expenses</CardTitle>
        <Text size="xs" c="dimmed">{`Up to ${longMonth(r.month)}`}</Text>
      </Group>
      {active.length === 0 && <EmptyState message={`No income or expenses in the 12 months to ${longMonth(r.month)}.`} />}
      {active.length === 1 && (
        <SingleMonthBars
          month={active[0].month}
          bars={[
            { label: 'Income', cents: active[0].incomeCents, color: 'var(--mm-chart-soft)' },
            { label: 'Expenses', cents: active[0].expenseCents, color: 'var(--mm-chart-main)' },
            { label: 'Net', cents: active[0].netCents, color: 'var(--mm-chart-accent)', colorBySign: true },
          ]}
        />
      )}
      {active.length > 1 && (
        <TrendChart
          title={`Income vs expenses, up to ${longMonth(r.month)}`}
          columns={['Income', 'Expenses', 'Net']}
          rows={data.map((p) => ({ month: p.month, values: [p.incomeCents, p.expenseCents, p.netCents] }))}
        >
          <ResponsiveContainer width="100%" height={280} initialDimension={{ width: 320, height: 280 }}>
            <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }} barGap={2} maxBarSize={48}>
              <CartesianGrid vertical={false} stroke="var(--mm-border)" />
              <XAxis dataKey="month" interval="equidistantPreserveStart" tickFormatter={shortMonth} stroke="var(--mm-muted)" tickLine={false} />
              <YAxis tickFormatter={euroTick} stroke="var(--mm-muted)" tickLine={false} axisLine={false} width={70} />
              <Tooltip content={<MonthTooltip />} isAnimationActive={false} cursor={{ fill: 'var(--mm-accent-soft)' }} />
              <Legend formatter={legendText} />
              <Bar isAnimationActive={false} dataKey="incomeCents" name="Income" fill="var(--mm-chart-soft)" radius={[4, 4, 0, 0]} />
              <Bar isAnimationActive={false} dataKey="expenseCents" name="Expenses" fill="var(--mm-chart-main)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </TrendChart>
      )}
    </Card>
  );
}
