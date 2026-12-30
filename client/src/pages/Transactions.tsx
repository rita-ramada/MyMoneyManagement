import type { Transaction } from '@mmm/shared/src/types';
import { Button, Card, Skeleton } from '@mantine/core';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, exportUrls, type TransactionFilter } from '../api';
import { formatEuros } from '../format';
import AddTransactionForm from '../components/AddTransactionForm';
import { RuleModal, type RuleDraft } from '../components/RuleModal';
import { FormDialog, useConfirm } from '../ui/dialogs';
import { EmptyState } from '../ui/EmptyState';
import { PageHeader } from '../ui/PageHeader';
import { ErrorText } from '../ui/ErrorText';
import { showDone } from '../ui/toast';
import { useInvalidate } from '../useInvalidate';
import { TransactionFilters, type FilterKey } from './transactions/TransactionFilters';
import { TransactionsTable } from './transactions/TransactionsTable';
import { DEFAULT_PAGE_SIZE, pagingFromParams, TransactionsPager, type PageSize } from './transactions/TransactionsPager';

function filterFromParams(p: URLSearchParams): TransactionFilter {
  const cat = p.get('categoryId');
  return {
    accountId: p.get('accountId') ? Number(p.get('accountId')) : undefined,
    categoryId: cat === 'none' ? 'none' : cat ? Number(cat) : undefined,
    month: p.get('month') || undefined,
    q: p.get('q') || undefined,
  };
}

const summary = (t: Pick<Transaction, 'description' | 'amountCents'>) => `${t.description}, ${formatEuros(t.amountCents)}`;

export default function Transactions() {
  const invalidate = useInvalidate();
  const [params, setParams] = useSearchParams();
  const filter = filterFromParams(params);
  const paging = pagingFromParams(params);
  // The page always opens locked; rows only change after pressing Edit.
  const [editMode, setEditMode] = useState(false);
  const [form, setForm] = useState<Transaction | 'new' | null>(null);
  const [ruleDraft, setRuleDraft] = useState<RuleDraft | null>(null);
  const { ask, dialog } = useConfirm();

  const accounts = useQuery({ queryKey: ['accounts'], queryFn: api.listAccounts });
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.listCategories });
  // Keep the previous rows on screen while a new filter or page loads, so the table doesn't blink.
  const txs = useQuery({
    queryKey: ['transactions', filter, paging],
    queryFn: () => api.listTransactions(filter, paging),
    placeholderData: keepPreviousData,
  });

  // A delete or recategorize can empty the last page: step back to the new last page.
  const stepBackTo = txs.data && !txs.isPlaceholderData && txs.data.rows.length === 0 && txs.data.total > 0 && paging.page > 1
    ? Math.ceil(txs.data.total / paging.pageSize)
    : null;
  useEffect(() => {
    if (stepBackTo === null) return;
    const next = new URLSearchParams(params);
    if (stepBackTo > 1) next.set('page', String(stepBackTo)); else next.delete('page');
    setParams(next, { replace: true });
  }, [stepBackTo, params, setParams]);

  const changed = () => invalidate('transactions', 'spending', 'netWorth', 'rules');
  // Kept per row: a mutation only remembers its last call, so another row saved meanwhile would hide a failure.
  const [failure, setFailure] = useState<{ id: number; what: string; error: unknown } | null>(null);
  const forget = (id: number) => setFailure((f) => (f?.id === id ? null : f));
  const recategorize = useMutation({
    mutationFn: ({ t, categoryId }: { t: Transaction; categoryId: number | null }) => api.updateTransaction(t.id, { categoryId }),
    onMutate: ({ t }) => forget(t.id),
    onError: (error, { t }) => setFailure({ id: t.id, what: `Category of ${t.description} not saved`, error }),
    onSuccess: (_saved, { t, categoryId }) => {
      changed();
      showDone('Category saved', `${t.description}: ${categories.data?.find((c) => c.id === categoryId)?.name ?? 'Uncategorized'}`);
    },
  });
  const remove = useMutation({
    mutationFn: (t: Transaction) => api.deleteTransaction(t.id),
    onMutate: (t) => forget(t.id),
    onError: (error, t) => setFailure({ id: t.id, what: `${t.description} not deleted`, error }),
    onSuccess: (_nothing, t) => { changed(); showDone('Transaction deleted', summary(t)); },
  });

  const setParam = (k: FilterKey, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    next.delete('page'); // a new filter starts on page 1
    setParams(next, { replace: true });
  };
  const list = useRef<HTMLDivElement>(null);
  const toListTop = () => list.current?.scrollIntoView({ block: 'start' });
  // Page changes push history entries, so back/forward walks through pages.
  const setPage = (page: number) => {
    const next = new URLSearchParams(params);
    if (page > 1) next.set('page', String(page)); else next.delete('page');
    setParams(next);
    toListTop();
  };
  const setPageSize = (size: PageSize) => {
    const next = new URLSearchParams(params);
    if (size !== DEFAULT_PAGE_SIZE) next.set('size', String(size)); else next.delete('size');
    next.delete('page');
    setParams(next);
    toListTop();
  };

  const actions = (
    <>
      <Button component="a" href={exportUrls.transactions(filter)} download variant="default">Export CSV</Button>
      <Button variant="default" disabled={!accounts.data?.length} onClick={() => setForm('new')}>Add transaction</Button>
      <Button variant={editMode ? 'light' : 'default'} onClick={() => setEditMode((e) => !e)}>{editMode ? 'Done' : 'Edit'}</Button>
    </>
  );

  return (
    <div className="page">
      <PageHeader title="Transactions" actions={actions} />
      <TransactionFilters filter={filter} accounts={accounts.data ?? []} categories={categories.data ?? []} onChange={setParam} />

      <FormDialog
        opened={form !== null && !!accounts.data && !!categories.data}
        onClose={() => setForm(null)}
        title={form === 'new' ? 'Add transaction' : 'Edit transaction'}
        size="lg"
      >
        {form && accounts.data && categories.data && (
          <AddTransactionForm
            key={form === 'new' ? 'new' : form.id}
            accounts={accounts.data}
            categories={categories.data}
            initial={form === 'new' ? undefined : form}
            onSaved={(t) => { if (form !== 'new') forget(form.id); setForm(null); changed(); showDone('Transaction saved', summary(t)); }}
          />
        )}
      </FormDialog>

      {ruleDraft && categories.data && <RuleModal draft={ruleDraft} categories={categories.data} onClose={() => setRuleDraft(null)} />}

      <ErrorText error={txs.error ?? accounts.error ?? categories.error} retry />
      <ErrorText error={failure?.error} failed={failure?.what} />
      <Card p={0} ref={list} style={{ scrollMarginTop: 16 }}>
        {txs.isLoading && <Skeleton height={240} />}
        {/* total, not rows: an emptied last page is stepping back, not "no matches" */}
        {txs.data?.total === 0 && <EmptyState message="No transactions match these filters." />}
        {!!txs.data?.rows.length && (
          <TransactionsTable
            rows={txs.data.rows}
            accounts={accounts.data ?? []}
            categories={categories.data ?? []}
            editing={editMode}
            onRecategorize={(t, categoryId) => recategorize.mutate({ t, categoryId })}
            onEdit={(t) => setForm(t)}
            onCreateRule={(t) => setRuleDraft({ text: t.merchantKey, categoryId: t.categoryId })}
            onDelete={(t) => ask({
              title: `Delete "${t.description}"?`,
              message: "This can't be undone.",
              onConfirm: () => remove.mutate(t),
            })}
          />
        )}
        {!!txs.data?.rows.length && (
          <TransactionsPager
            page={paging.page}
            pageSize={paging.pageSize}
            total={txs.data.total}
            onPage={setPage}
            onPageSize={setPageSize}
          />
        )}
      </Card>

      {dialog}
    </div>
  );
}
