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
const DAY_MS = 86_400_000;
const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Pure rules behind the bell. `all` must be sorted newest first (as the server returns it). */
export function buildNotifications(input: {
  uncategorized: Transaction[]; all: Transaction[]; accounts: Account[]; today: string;
}): AppNotification[] {
  const { uncategorized, all, accounts, today } = input;
  if (accounts.length === 0) {
    return [{ id: 'no-accounts', title: 'No accounts yet', detail: 'Add your bank account to start', actionLabel: 'Set up', to: '/settings', tone: 'amber' }];
  }
  const out: AppNotification[] = [];
  const n = uncategorized.length;
  if (n > 0) {
    out.push({
      id: 'uncategorized', title: `${n} uncategorized transaction${n === 1 ? '' : 's'}`,
      detail: 'Pick a category so reports are right', actionLabel: 'Review', to: '/transactions?categoryId=none', tone: 'violet',
    });
  }
  const lastImport = all.find((t) => t.origin === 'import');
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

/** Bell items from existing endpoints. Any failing query → no items (the bell must never break a page). */
export function useNotifications(): { items: AppNotification[]; isLoading: boolean } {
  const uncategorized = useQuery({ queryKey: ['transactions', { categoryId: 'none' }], queryFn: () => api.listTransactions({ categoryId: 'none' }) });
  const all = useQuery({ queryKey: ['transactions', {}], queryFn: () => api.listTransactions({}) });
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: api.listAccounts });
  const queries = [uncategorized, all, accounts];
  const isLoading = queries.some((q) => q.isLoading);
  if (queries.some((q) => q.isError) || !uncategorized.data || !all.data || !accounts.data) return { items: [], isLoading };
  return {
    items: buildNotifications({ uncategorized: uncategorized.data, all: all.data, accounts: accounts.data, today: todayIso() }),
    isLoading,
  };
}
