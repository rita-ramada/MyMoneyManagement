import { Anchor, Box, Button, Card, Group, Skeleton, Stack, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, type NetWorthPoint } from '../api';
import { currentMonthIso } from '../format';
import { categoryColor } from '../ui/categoryColor';
import { EmptyState } from '../ui/EmptyState';
import { ErrorText } from '../ui/ErrorText';
import { HeroCard, type HeroChange } from '../ui/HeroCard';
import { Money } from '../ui/Money';
import { PageHeader } from '../ui/PageHeader';
import { Sparkline } from '../ui/Sparkline';

const RECENT_ROWS = 6;
const TOP_CATEGORIES = 4;

const monthDate = (m: string) => new Date(`${m}-01T00:00:00`);
const monthLabel = (m: string) => monthDate(m).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const monthName = (m: string) => monthDate(m).toLocaleDateString('en-GB', { month: 'long' });
const dayLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

function netWorthChange(series: NetWorthPoint[]): HeroChange | null {
  if (series.length < 2) return null;
  const prev = series[series.length - 2];
  const last = series[series.length - 1];
  const cents = last.totalCents - prev.totalCents;
  const pct = prev.totalCents === 0 ? null : (cents / Math.abs(prev.totalCents)) * 100;
  return { cents, pct, vsLabel: monthName(prev.month) };
}

function NetWorthCard() {
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ['netWorth'], queryFn: () => api.netWorth() });
  if (q.isLoading) return <Skeleton height={220} radius="lg" />;
  if (q.error) return <ErrorText error={q.error} />;
  const series = q.data ?? [];
  const last = series.at(-1);
  if (!last) {
    return <Card><EmptyState message="Add an account with an opening balance in Settings to start." /></Card>;
  }
  return (
    <HeroCard label="Net worth" cents={last.totalCents} change={netWorthChange(series)} onClick={() => navigate('/net-worth')}>
      {series.length < 2
        ? <Text size="xs" mt="sm" style={{ color: 'rgba(255,255,255,.8)' }}>The trend appears once there's a second month.</Text>
        : <Box mt="xs"><Sparkline values={series.map((p) => p.totalCents)} /></Box>}
      <Group gap="xl" mt="sm">
        <Box>
          <Text size="xs" style={{ color: 'rgba(255,255,255,.8)' }}>Bank accounts</Text>
          <Money cents={last.bankCents} fw={700} />
        </Box>
        <Box>
          <Text size="xs" style={{ color: 'rgba(255,255,255,.8)' }}>Investments</Text>
          <Money cents={last.investmentsCents} fw={700} />
        </Box>
      </Group>
    </HeroCard>
  );
}

function Figure({ label, cents }: { label: string; cents: number }) {
  return (
    <Box>
      <Text size="xs" c="dimmed">{label}</Text>
      <Money cents={cents} fw={700} />
    </Box>
  );
}

function ThisMonthCard() {
  const current = currentMonthIso();
  const [month, setMonth] = useState(current);
  const report = useQuery({ queryKey: ['spending', month, undefined], queryFn: () => api.spendingReport(month, undefined) });
  const latest = useQuery({ queryKey: ['transactions', {}], queryFn: () => api.listTransactions({}) });
  const r = report.data;
  // Only categories with spending this month; the server also lists last month's (cents 0) and net refunds (< 0).
  const spent = r ? r.byCategory.filter((c) => c.cents > 0) : [];
  const isEmpty = r && r.totalExpenseCents === 0 && r.totalIncomeCents === 0 && r.investedCents === 0 && spent.length === 0;
  const fallback = latest.data?.[0]?.date.slice(0, 7);
  const total = spent.reduce((s, c) => s + c.cents, 0);

  return (
    <Card>
      <Group justify="space-between" mb="xs">
        <Text fw={700}>This month</Text>
        <Group gap="xs">
          <Text size="xs" c="dimmed">{monthLabel(month)}</Text>
          <Anchor component={Link} to="/spending" size="xs">See all →</Anchor>
        </Group>
      </Group>
      <ErrorText error={report.error} />
      {report.isLoading && <Skeleton height={140} />}
      {r && isEmpty && (
        <EmptyState
          message={`No transactions in ${monthLabel(month)} yet.`}
          action={fallback && fallback !== month && (
            <Button variant="default" size="xs" onClick={() => setMonth(fallback)}>
              {`Show ${monthLabel(fallback)} instead`}
            </Button>
          )}
        />
      )}
      {r && !isEmpty && (
        <>
          <Group gap="xl">
            <Figure label="Spent" cents={r.totalExpenseCents} />
            <Figure label="Income" cents={r.totalIncomeCents} />
            <Figure label="Invested" cents={r.investedCents} />
          </Group>
          {total > 0 && (
            <Box my="sm" style={{ display: 'flex', height: 10, borderRadius: 999, overflow: 'hidden' }} aria-hidden="true">
              {spent.map((c) => (
                <span key={c.categoryId ?? 'none'} style={{ width: `${(c.cents / total) * 100}%`, background: categoryColor(c.categoryId) }} />
              ))}
            </Box>
          )}
          <Stack gap={0}>
            {spent.slice(0, TOP_CATEGORIES).map((c) => (
              <Group key={c.categoryId ?? 'none'} justify="space-between" py={6} className="home-row">
                <Group gap={8}>
                  <span className="dot" style={{ background: categoryColor(c.categoryId) }} />
                  <Text size="sm">{c.name}</Text>
                </Group>
                <Money cents={c.cents} size="sm" />
              </Group>
            ))}
          </Stack>
        </>
      )}
    </Card>
  );
}

function RecentCard() {
  const q = useQuery({ queryKey: ['transactions', {}], queryFn: () => api.listTransactions({}) });
  const rows = (q.data ?? []).slice(0, RECENT_ROWS);
  return (
    <Card className="home-span">
      <Group justify="space-between" mb="xs">
        <Text fw={700}>Recent</Text>
        <Anchor component={Link} to="/transactions" size="xs">See all →</Anchor>
      </Group>
      <ErrorText error={q.error} />
      {q.isLoading && <Skeleton height={160} />}
      {q.data && rows.length === 0 && <EmptyState message="No transactions yet." />}
      <Stack gap={0}>
        {rows.map((t) => (
          <Group key={t.id} justify="space-between" wrap="nowrap" py={6} className="home-row">
            <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
              <Text size="sm" c="dimmed" w={48} style={{ flex: 'none' }}>{dayLabel(t.date)}</Text>
              <Text size="sm" truncate>{t.description}</Text>
            </Group>
            <Money cents={t.amountCents} colorBySign size="sm" />
          </Group>
        ))}
      </Stack>
    </Card>
  );
}

export default function Home() {
  const navigate = useNavigate();
  return (
    <Box maw={1200} mx="auto">
      <PageHeader
        title="Overview"
        actions={<Button variant="gradient" onClick={() => navigate('/import')}>+ Import CSV</Button>}
      />
      <div className="home-grid">
        <NetWorthCard />
        <ThisMonthCard />
        <RecentCard />
      </div>
    </Box>
  );
}
