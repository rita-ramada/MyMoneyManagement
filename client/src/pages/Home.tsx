import { Anchor, Box, Card, Group, Skeleton, Stack, Text } from '@mantine/core';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, AppNotRunningError } from '../api';
import { currentMonthIso } from '../format';
import { CategoryIcon } from '../ui/CategoryIcon';
import { EmptyState } from '../ui/EmptyState';
import { ErrorText } from '../ui/ErrorText';
import { Money } from '../ui/Money';
import { NetWorthHero } from '../ui/NetWorthHero';
import { PageHeader } from '../ui/PageHeader';
import { useCategories } from '../ui/useCategories';
import { RingCard } from './home/RingCard';
import { SpentCard } from './home/SpentCard';

const RECENT_ROWS = 6;

const dayLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

const useNetWorth = () => useQuery({ queryKey: ['netWorth'], queryFn: () => api.netWorth() });

/** Newest rows, shared by Recent and the month to offer when the chosen one is empty, so Home makes one small request. */
function useRecent() {
  const paging = { pageSize: RECENT_ROWS };
  return useQuery({ queryKey: ['transactions', {}, paging], queryFn: () => api.listTransactions({}, paging) });
}

function NetWorthCard() {
  const q = useNetWorth();
  if (q.isLoading) return <Skeleton height={220} radius="lg" />;
  if (q.error && !q.data) return <ErrorText error={q.error} retry />;
  const series = q.data ?? [];
  if (series.length === 0) {
    return <Card><EmptyState message="Add an account with an opening balance in Settings to start." /></Card>;
  }
  return (
    <div>
      <ErrorText error={q.error} retry />
      <NetWorthHero series={series} trend to="/net-worth" />
    </div>
  );
}

function RecentCard() {
  const q = useRecent();
  const categories = useCategories();
  const rows = q.data?.rows ?? [];
  const categoryName = (id: number | null) => (id === null ? 'Uncategorized' : categories.data?.find((c) => c.id === id)?.name);
  return (
    <Card>
      <Group justify="space-between" mb="xs">
        <Text fz={17} fw={500}>Recent</Text>
        <Anchor component={Link} to="/transactions" size="xs">See all →</Anchor>
      </Group>
      <ErrorText error={q.error} retry />
      {q.isLoading && <Skeleton height={160} />}
      {q.data && rows.length === 0 && <EmptyState message="No transactions yet." />}
      <Stack gap={0}>
        {rows.map((t) => (
          <Group key={t.id} justify="space-between" wrap="nowrap" py={8} className="home-row">
            <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
              <CategoryIcon categoryId={t.categoryId} size={34} />
              <div style={{ minWidth: 0 }}>
                <Text size="sm" truncate>{t.description}</Text>
                <Text size="xs" c="dimmed" truncate>{[dayLabel(t.date), categoryName(t.categoryId)].filter(Boolean).join(' · ')}</Text>
              </div>
            </Group>
            <Money cents={t.amountCents} colorBySign size="sm" />
          </Group>
        ))}
      </Stack>
    </Card>
  );
}

export default function Home() {
  const current = currentMonthIso();
  const [month, setMonth] = useState(current);
  // The month before stays on screen until the next one is here. Titles come from the report, so they always match it.
  const report = useQuery({ queryKey: ['spending', month, undefined], queryFn: () => api.spendingReport(month, undefined), placeholderData: keepPreviousData });
  const netWorth = useNetWorth();
  const recent = useRecent();
  // When the app is stopped, say it once instead of in every card.
  const stopped = [report, netWorth, recent].every((q) => q.error instanceof AppNotRunningError && !q.data) ? report.error : null;
  return (
    <Box>
      <PageHeader title="Overview" />
      {stopped ? <ErrorText error={stopped} retry /> : (
        <div className="home-grid">
          <SpentCard month={month} current={current} report={report.data} error={report.error} onMonth={setMonth} latestMonth={recent.data?.rows[0]?.date.slice(0, 7)} />
          {(report.data || !report.error) && <RingCard report={report.data} current={current} />}
          <NetWorthCard />
          <RecentCard />
        </div>
      )}
    </Box>
  );
}
