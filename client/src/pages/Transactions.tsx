import type { Transaction } from '@mmm/shared/src/types';
import { Button, Card, Group, Modal, Skeleton, Text } from '@mantine/core';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, exportUrls, type TransactionFilter } from '../api';
import AddTransactionForm from '../components/AddTransactionForm';
import { RuleModal, type RuleDraft } from '../components/RuleModal';
import { EmptyState } from '../ui/EmptyState';
import { PageHeader } from '../ui/PageHeader';
import { ErrorText } from '../ui/ErrorText';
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

export default function Transactions() {
  const invalidate = useInvalidate();
  const [params, setParams] = useSearchParams();
  const filter = filterFromParams(params);
  const paging = pagingFromParams(params);
  // The page always opens locked; rows only change after pressing Edit.
  const [editMode, setEditMode] = useState(false);
  const [form, setForm] = useState<Transaction | 'new' | null>(null);
  const [ruleDraft, setRuleDraft] = useState<RuleDraft | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Transaction | null>(null);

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
  const recategorize = useMutation({
    mutationFn: ({ id, categoryId }: { id: number; categoryId: number | null }) => api.updateTransaction(id, { categoryId }),
    onSuccess: changed,
  });
  const remove = useMutation({ mutationFn: (id: number) => api.deleteTransaction(id), onSuccess: changed });

  const setParam = (k: FilterKey, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    next.delete('page'); // a new filter starts on page 1
    setParams(next, { replace: true });
  };
  // Page changes push history entries, so back/forward walks through pages.
  const setPage = (page: number) => {
    const next = new URLSearchParams(params);
    if (page > 1) next.set('page', String(page)); else next.delete('page');
    setParams(next);
  };
  const setPageSize = (size: PageSize) => {
    const next = new URLSearchParams(params);
    if (size !== DEFAULT_PAGE_SIZE) next.set('size', String(size)); else next.delete('size');
    next.delete('page');
    setParams(next);
  };

  const actions = (
    <>
      <Button component="a" href={exportUrls.transactions(filter)} download variant="default">Export CSV</Button>
      <Button variant="default" disabled={!accounts.data?.length} onClick={() => setForm('new')}>Add transaction</Button>
      <Button variant={editMode ? 'light' : 'default'} onClick={() => { setEditMode((e) => !e); setConfirmDelete(null); }}>{editMode ? 'Done' : 'Edit'}</Button>
    </>
  );

  return (
    <div className="page">
      <PageHeader title="Transactions" actions={actions} />
      <TransactionFilters filter={filter} accounts={accounts.data ?? []} categories={categories.data ?? []} onChange={setParam} />

      <Modal
        opened={form !== null && !!accounts.data && !!categories.data}
        onClose={() => setForm(null)}
        title={form === 'new' ? 'Add transaction' : 'Edit transaction'}
        size="lg"
        centered
      >
        {form && accounts.data && categories.data && (
          <AddTransactionForm
            key={form === 'new' ? 'new' : form.id}
            accounts={accounts.data}
            categories={categories.data}
            initial={form === 'new' ? undefined : form}
            onSaved={() => { setForm(null); changed(); }}
            onCancel={() => setForm(null)}
          />
        )}
      </Modal>

      {ruleDraft && categories.data && <RuleModal draft={ruleDraft} categories={categories.data} onClose={() => setRuleDraft(null)} />}

      <ErrorText error={txs.error ?? recategorize.error ?? remove.error} />
      <Card p={0}>
        {txs.isLoading && <Skeleton height={240} />}
        {/* total, not rows: an emptied last page is stepping back, not "no matches" */}
        {txs.data?.total === 0 && <EmptyState message="No transactions match these filters." />}
        {!!txs.data?.rows.length && (
          <TransactionsTable
            rows={txs.data.rows}
            accounts={accounts.data ?? []}
            categories={categories.data ?? []}
            editing={editMode}
            onRecategorize={(t, categoryId) => recategorize.mutate({ id: t.id, categoryId })}
            onEdit={(t) => setForm(t)}
            onCreateRule={(t) => setRuleDraft({ text: t.merchantKey, categoryId: t.categoryId })}
            onDelete={(t) => setConfirmDelete(t)}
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

      <Modal opened={confirmDelete !== null} onClose={() => setConfirmDelete(null)} title={`Delete "${confirmDelete?.description ?? ''}"?`} centered>
        <Text size="sm" c="dimmed" mb="md">This can't be undone.</Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={() => setConfirmDelete(null)}>Cancel</Button>
          <Button color="red" onClick={() => { if (confirmDelete) remove.mutate(confirmDelete.id); setConfirmDelete(null); }}>Delete</Button>
        </Group>
      </Modal>
    </div>
  );
}
