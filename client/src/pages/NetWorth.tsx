import { Button, Card, Skeleton, Stack } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, type NetWorthPoint } from '../api';
import { formatEuros } from '../format';
import { CardTitle } from '../ui/CardTitle';
import { euroTick, legendText, shortMonth, SingleMonthBars, tooltipItem, tooltipStyle, TrendChart } from '../ui/charts';
import { EmptyState } from '../ui/EmptyState';
import { ErrorText } from '../ui/ErrorText';
import { NetWorthHero } from '../ui/NetWorthHero';
import { PageHeader } from '../ui/PageHeader';

function OverTimeCard({ series }: { series: NetWorthPoint[] }) {
  return (
    <Card>
      <CardTitle>Over time</CardTitle>
      {series.length === 1 ? (
        <SingleMonthBars
          month={series[0].month}
          bars={[
            { label: 'Bank accounts', cents: series[0].bankCents, color: 'var(--mm-chart-accent)' },
            { label: 'Investments', cents: series[0].investmentsCents, color: 'var(--mm-chart-main)' },
          ]}
        />
      ) : (
        <TrendChart
          title="Over time"
          columns={['Bank accounts', 'Investments', 'Total']}
          rows={series.map((p) => ({ month: p.month, values: [p.bankCents, p.investmentsCents, p.totalCents] }))}
        >
          <ResponsiveContainer width="100%" height={320} initialDimension={{ width: 320, height: 320 }}>
            <AreaChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--mm-border)" />
              <XAxis dataKey="month" tickFormatter={shortMonth} stroke="var(--mm-muted)" tickLine={false} />
              <YAxis tickFormatter={euroTick} stroke="var(--mm-muted)" tickLine={false} axisLine={false} width={80} />
              <Tooltip
                formatter={(v: number, name: string) => [formatEuros(v), name]}
                labelFormatter={(m: string) => shortMonth(m)}
                contentStyle={tooltipStyle} itemStyle={tooltipItem} isAnimationActive={false}
              />
              <Legend formatter={legendText} />
              <Area isAnimationActive={false} type="monotone" dataKey="bankCents" name="Bank accounts" stackId="nw" stroke="var(--mm-chart-accent)" fill="var(--mm-chart-accent)" fillOpacity={0.35} strokeWidth={2} />
              <Area isAnimationActive={false} type="monotone" dataKey="investmentsCents" name="Investments" stackId="nw" stroke="var(--mm-chart-main)" fill="var(--mm-chart-main)" fillOpacity={0.35} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </TrendChart>
      )}
    </Card>
  );
}

export default function NetWorth() {
  const q = useQuery({ queryKey: ['netWorth'], queryFn: () => api.netWorth() });
  const series = q.data ?? [];
  return (
    <div className="page">
      <PageHeader title="Net worth" />
      <ErrorText error={q.error} retry />
      {q.isLoading && <Skeleton height={320} radius="lg" />}
      {q.data && series.length === 0 && (
        <Card>
          <EmptyState
            message="Add an account with an opening balance in Settings to start."
            action={<Button component={Link} to="/settings" variant="default" size="xs">Open Settings</Button>}
          />
        </Card>
      )}
      {series.length > 0 && (
        <Stack gap="md">
          <NetWorthHero series={series} glass />
          <OverTimeCard series={series} />
        </Stack>
      )}
    </div>
  );
}
