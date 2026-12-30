import type { SpendingSummary } from '@mmm/shared/src/types';
import { Anchor, Card, Select, Skeleton, Stack, Text } from '@mantine/core';
import { MonthPickerInput } from '@mantine/dates';
import { IconBuildingBank, IconCalendar } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api';
import { formatEuros } from '../format';
import { CardTitle } from '../ui/CardTitle';
import { CategoryIcon } from '../ui/CategoryIcon';
import { euroTick, legendText, longMonth, shortMonth, SingleMonthBars, tooltipItem, tooltipStyle, TrendChart } from '../ui/charts';
import { EmptyState } from '../ui/EmptyState';
import { ErrorText } from '../ui/ErrorText';
import { FilterBar } from '../ui/FilterBar';
import { Money } from '../ui/Money';
import { PageHeader } from '../ui/PageHeader';
import { StatCard } from '../ui/StatCard';

export function deltaLabel(cents: number, prevCents: number): string {
  if (prevCents === 0) return cents > 0 ? 'new' : '—';
  const pct = Math.round(((cents - prevCents) / prevCents) * 100);
  if (pct === 0) return '0%';
  return `${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}%`;
}

type MonthTotals = SpendingSummary['last12'][number];
const hasData = (p: MonthTotals) => p.incomeCents !== 0 || p.expenseCents !== 0;

/** Drops the empty months before the first one with data; gaps after it stay. */
export function sinceFirstData(points: MonthTotals[]): MonthTotals[] {
  const first = points.findIndex(hasData);
  return first === -1 ? [] : points.slice(first);
}

function previousMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

function CategoriesCard({ report: r }: { report: SpendingSummary }) {
  const max = Math.max(1, ...r.byCategory.map((c) => c.cents));
  // Without a previous month every category would read "new", which says nothing.
  const comparable = r.byCategory.some((c) => c.prevCents > 0);
  return (
    <Card className="glass">
      <CardTitle>Expenses by category</CardTitle>
      {r.byCategory.length === 0 ? <EmptyState message="No expenses this month." /> : (
        <>
          <div className="hbars">
            {r.byCategory.map((c, i) => (
              <div className={`hbar${comparable ? '' : ' hbar-plain'}`} key={c.categoryId ?? 'none'} title={`${c.name}: ${formatEuros(c.cents)} (previous month ${formatEuros(c.prevCents)})`}>
                <span className="hbar-label"><CategoryIcon categoryId={c.categoryId} size={24} /><span>{c.name}</span></span>
                <span className="bar-track">
                  <span className="bar-fill" data-testid={`bar-${c.name}`} style={{ width: `${(c.cents / max) * 100}%`, background: i === 0 ? 'var(--mm-chart-accent)' : 'var(--mm-chart-main)' }} />
                </span>
                <Money cents={c.cents} size="sm" fw={600} />
                {comparable && <span className="muted hbar-delta" data-testid={`delta-${c.name}`}>{deltaLabel(c.cents, c.prevCents)}</span>}
              </div>
            ))}
          </div>
          <Text size="sm" c="dimmed" mt="sm">
            {comparable
              ? `Change is against ${longMonth(previousMonth(r.month))}.`
              : `No spending in ${longMonth(previousMonth(r.month))} to compare with.`}
          </Text>
        </>
      )}
    </Card>
  );
}

function MerchantsCard({ report: r }: { report: SpendingSummary }) {
  return (
    <Card>
      <CardTitle>Top merchants</CardTitle>
      {r.topMerchants.length === 0 ? <EmptyState message="No payments this month." /> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Merchant</th><th className="num">Spent</th><th className="num">Payments</th></tr></thead>
            <tbody>
              {r.topMerchants.map((mm) => (
                <tr key={mm.merchantKey}><td>{mm.merchantKey}</td><td className="num">{formatEuros(mm.cents)}</td><td className="num">{mm.count}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function HistoryCard({ report: r }: { report: SpendingSummary }) {
  const data = sinceFirstData(r.last12);
  const active = data.filter(hasData);
  return (
    <Card>
      <CardTitle>Income vs expenses, last 12 months</CardTitle>
      {active.length === 0 && <EmptyState message="No income or expenses in the last 12 months." />}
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
          title="Income vs expenses, last 12 months"
          columns={['Income', 'Expenses', 'Net']}
          rows={data.map((p) => ({ month: p.month, values: [p.incomeCents, p.expenseCents, p.netCents] }))}
        >
          <ResponsiveContainer width="100%" height={280} initialDimension={{ width: 320, height: 280 }}>
            <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }} barGap={2} maxBarSize={48}>
              <CartesianGrid vertical={false} stroke="var(--mm-border)" />
              <XAxis dataKey="month" tickFormatter={shortMonth} stroke="var(--mm-muted)" tickLine={false} />
              <YAxis tickFormatter={euroTick} stroke="var(--mm-muted)" tickLine={false} axisLine={false} width={70} />
              <Tooltip
                formatter={(v: number, name: string) => [formatEuros(v), name]}
                labelFormatter={(m: string) => shortMonth(m)}
                contentStyle={tooltipStyle} itemStyle={tooltipItem} isAnimationActive={false}
                cursor={{ fill: 'var(--mm-accent-soft)' }}
              />
              <Legend formatter={legendText} />
              <Bar isAnimationActive={false} dataKey="incomeCents" name="Income" fill="var(--mm-chart-soft)" radius={[4, 4, 0, 0]} />
              <Bar isAnimationActive={false} dataKey="expenseCents" name="Expenses" fill="var(--mm-chart-main)" radius={[4, 4, 0, 0]} />
              <Line isAnimationActive={false} dataKey="netCents" name="Net" stroke="var(--mm-chart-accent)" strokeWidth={2} dot={{ r: 4 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </TrendChart>
      )}
    </Card>
  );
}

export default function Spending() {
  // In the address, so Back and reload keep them.
  const [params, setParams] = useSearchParams();
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.exec(params.get('month') ?? '')?.[0];
  const accountId = Number(params.get('accountId')) || undefined;
  const setParam = (key: 'month' | 'accountId', value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: api.listAccounts });
  const report = useQuery({ queryKey: ['spending', month, accountId], queryFn: () => api.spendingReport(month, accountId) });
  const r = report.data;
  const shown = month ?? r?.month;

  return (
    <div className="page">
      <PageHeader title="Spending" />
      <FilterBar>
        <MonthPickerInput
          aria-label={`Month: ${shown ? longMonth(shown) : 'Latest month'}`}
          leftSection={<IconCalendar size={16} />}
          placeholder="Latest month"
          w={180}
          valueFormat="MMMM YYYY"
          value={shown ? `${shown}-01` : null}
          onChange={(v) => { if (v) setParam('month', String(v).slice(0, 7)); }}
        />
        <Select
          aria-label="Account"
          leftSection={<IconBuildingBank size={16} />}
          placeholder="All accounts"
          clearable
          w={180}
          data={accounts.data?.map((a) => ({ value: String(a.id), label: a.name })) ?? []}
          value={accountId === undefined ? null : String(accountId)}
          onChange={(v) => setParam('accountId', v)}
        />
      </FilterBar>
      <ErrorText error={report.error ?? accounts.error} retry />
      {report.isLoading && <Skeleton height={320} radius="lg" />}

      {r && (
        <Stack gap="md">
          <div className="stats">
            <StatCard testId="tile-expenses" label="Expenses" cents={r.totalExpenseCents} />
            <StatCard testId="tile-income" label="Income" cents={r.totalIncomeCents} />
            <StatCard testId="tile-net" label="Net (saved)" cents={r.totalIncomeCents - r.totalExpenseCents} colorBySign />
            <StatCard testId="tile-invested" label="Invested this month" cents={r.investedCents} />
            {r.uncategorizedCount > 0 && (
              <StatCard testId="tile-uncategorized" label="Needs a category">
                <Anchor component={Link} to={`/transactions?categoryId=none&month=${r.month}`} fw={600} mt={4}>
                  {r.uncategorizedCount} uncategorized
                </Anchor>
              </StatCard>
            )}
          </div>
          <div className="grid2">
            <CategoriesCard report={r} />
            <MerchantsCard report={r} />
          </div>
          <HistoryCard report={r} />
        </Stack>
      )}
    </div>
  );
}
