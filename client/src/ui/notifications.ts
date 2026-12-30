import type { Account, Transaction } from '@mmm/shared/src/types';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { todayIso } from '../format';

export interface AppNotification {
  id: 'uncategorized' | 'stale-import' | 'no-imports' | 'no-accounts';
  title: string;
  detail: string;
  actionLabel: string;
  to: string;
  tone: 'violet' | 'amber';
}

const STALE_AFTER_DAYS = 30;
const BELL_STALE_MS = 30_000;
const ONE_ROW = { pageSize: 1 };
const DAY_MS = 86_400_000;
const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Pure rules behind the bell. `latestImport` is the newest row with origin 'import', if any. */
export function buildNotifications(input: {
  uncategorizedCount: number; latestImport: Transaction | undefined; accounts: Account[]; today: string;
}): AppNotification[] {
  const { uncategorizedCount: n, latestImport: lastImport, accounts, today } = input;
  if (accounts.length === 0) {
    return [{ id: 'no-accounts', title: 'No accounts yet', detail: 'Add your bank account to start', actionLabel: 'Set up', to: '/settings', tone: 'amber' }];
  }
  const out: AppNotification[] = [];
  if (n > 0) {
    out.push({
      id: 'uncategorized', title: `${n} uncategorized transaction${n === 1 ? '' : 's'}`,
      detail: 'Pick a category so reports are right', actionLabel: 'Review', to: '/transactions?categoryId=none', tone: 'violet',
    });
  }
  if (!lastImport) {
    out.push({ id: 'no-imports', title: 'No imports yet', detail: 'Import a bank CSV to get started', actionLabel: 'Import', to: '/import', tone: 'amber' });
  } else {
    const days = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${lastImport.date}T00:00:00Z`)) / DAY_MS);
    if (days > STALE_AFTER_DAYS) {
      const account = accounts.find((a) => a.id === lastImport.accountId);
      out.push({
        id: 'stale-import', title: `Last import ${days} days ago`,
        detail: `${account ? `${account.name} · ` : ''}latest row ${shortDate(lastImport.date)}`,
        actionLabel: 'Import', to: '/import', tone: 'amber',
      });
    }
  }
  return out;
}

/** Bell items from existing endpoints. Any failing query → `failed` and no items (the bell must never break a page). */
export function useNotifications(): { items: AppNotification[]; isLoading: boolean; failed: boolean } {
  // The header remounts on every page; a short staleTime stops a refetch per navigation (#14).
  // Imports and edits still invalidate these keys, so the bell stays current.
  const uncategorized = useQuery({
    queryKey: ['transactions', { categoryId: 'none' }, ONE_ROW],
    queryFn: () => api.listTransactions({ categoryId: 'none' }, ONE_ROW),
    staleTime: BELL_STALE_MS,
  });
  const imported = useQuery({
    queryKey: ['transactions', { origin: 'import' }, ONE_ROW],
    queryFn: () => api.listTransactions({ origin: 'import' }, ONE_ROW),
    staleTime: BELL_STALE_MS,
  });
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: api.listAccounts, staleTime: BELL_STALE_MS });
  const queries = [uncategorized, imported, accounts];
  const isLoading = queries.some((q) => q.isLoading);
  const failed = queries.some((q) => q.isError);
  if (failed || !uncategorized.data || !imported.data || !accounts.data) return { items: [], isLoading, failed };
  return {
    items: buildNotifications({
      uncategorizedCount: uncategorized.data.total, latestImport: imported.data.rows[0], accounts: accounts.data, today: todayIso(),
    }),
    isLoading,
    failed,
  };
}
