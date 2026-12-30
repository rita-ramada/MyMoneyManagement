import { Skeleton } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { currentMonthIso } from '../format';
import { ErrorText } from '../ui/ErrorText';
import { PageHeader } from '../ui/PageHeader';
import { HistoryCard } from './spending/HistoryCard';
import { MerchantsCard } from './spending/MerchantsCard';
import { RingPanel } from './spending/RingPanel';
import { TopCard } from './spending/TopCard';

export default function Spending() {
  const current = currentMonthIso();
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
  const report = useQuery({
    queryKey: ['spending', month, accountId],
    queryFn: () => api.spendingReport(month, accountId),
    // The month before stays on screen until the next one is here, but never another account's figures.
    placeholderData: (prev, query) => (query?.queryKey[2] === accountId ? prev : undefined),
  });
  const r = report.data;

  return (
    <div className="page">
      <PageHeader title="Spending" />
      <ErrorText error={report.error ?? accounts.error} retry />
      <div className={r || report.isLoading ? 'spending-grid' : undefined}>
        <TopCard
          month={month ?? r?.month}
          current={current}
          accountId={accountId}
          accounts={accounts.data ?? []}
          report={r}
          onMonth={(m) => setParam('month', m)}
          onAccount={(id) => setParam('accountId', id)}
        />
        {!r && report.isLoading && <Skeleton className="spending-ring" height={480} radius="lg" />}
        {r && (
          <>
            <RingPanel report={r} current={current} accountId={accountId} />
            <HistoryCard report={r} />
            <MerchantsCard report={r} />
          </>
        )}
      </div>
    </div>
  );
}
