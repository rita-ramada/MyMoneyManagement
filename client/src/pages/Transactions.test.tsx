import type { Account, Category, Transaction } from '@mmm/shared/src/types';
import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api';
import { formatEuros } from '../format';
import { renderWithProviders } from '../test-utils';
import Transactions from './Transactions';

vi.mock('../api', async (orig) => {
  const real = await orig<typeof import('../api')>();
  return { ...real, api: Object.fromEntries(Object.keys(real.api).map((k) => [k, vi.fn()])) };
});
const m = api as unknown as Record<string, ReturnType<typeof vi.fn>>;
const norm = (s: string | null) => (s ?? '').replace(/\s/g, ' ');
const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

const santander: Account = { id: 1, name: 'Santander', bankProfileId: 1, openingBalanceCents: 0, openingBalanceDate: '2026-01-01' };
const categories: Category[] = [{ id: 1, name: 'Groceries', kind: 'expense' }, { id: 2, name: 'Salary', kind: 'income' }];
const tx = (p: Partial<Transaction>): Transaction => ({
  id: 1, accountId: 1, date: '2026-08-10', description: 'X', merchantKey: 'X', amountCents: -100,
  categoryId: null, categorySource: 'manual', origin: 'import', importBatchId: 1, dedupeHash: 'h', ...p,
});
const rows = [
  tx({ id: 11, description: 'Mindpoint', amountCents: -4800, categoryId: 1 }),
  tx({ id: 12, description: 'Refund', amountCents: 500, categoryId: null }),
];

const renderPage = (route = '/transactions') => renderWithProviders(<Transactions />, { route });

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  m.listAccounts.mockResolvedValue([santander]);
  m.listCategories.mockResolvedValue(categories);
  m.listTransactions.mockResolvedValue(rows);
  m.updateTransaction.mockResolvedValue(rows[0]);
  m.deleteTransaction.mockResolvedValue(undefined);
});

describe('Transactions — locked page', () => {
  test('locked by default', async () => {
    renderPage();
    expect(await screen.findByText('Mindpoint')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getByText('Groceries')).toBeInTheDocument();
    expect(screen.queryAllByLabelText(/Category for/)).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Delete Mindpoint' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  test('still locked when opened from the bell', async () => {
    renderPage('/transactions?categoryId=none');
    expect(await screen.findByText('Refund')).toBeInTheDocument();
    expect(screen.queryAllByLabelText(/Category for/)).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Delete Refund' })).toBeNull();
  });

  test('top bar order: Export CSV, Add transaction, Edit, then the bell', async () => {
    renderPage();
    await screen.findByText('Mindpoint');
    const exp = screen.getByRole('link', { name: 'Export CSV' });
    const add = screen.getByRole('button', { name: 'Add transaction' });
    const edit = screen.getByRole('button', { name: 'Edit' });
    const bell = screen.getByRole('button', { name: 'Notifications' });
    expect(follows(exp, add) && follows(add, edit) && follows(edit, bell)).toBe(true);
  });

  test('Export CSV carries the filters', async () => {
    renderPage('/transactions?month=2026-08&q=shop');
    const href = (await screen.findByRole('link', { name: 'Export CSV' })).getAttribute('href')!;
    expect(href).toContain('month=2026-08');
    expect(href).toContain('q=shop');
  });

  test('month filter shows the month in English', async () => {
    renderPage('/transactions?month=2026-08');
    expect(await screen.findByText('August 2026')).toBeInTheDocument();
  });

  test('amounts are signed and dates are readable', async () => {
    renderPage();
    expect(await screen.findByText(norm(`+${formatEuros(500)}`))).toBeInTheDocument();
    expect(screen.getAllByText('10 Aug 2026').length).toBeGreaterThan(0);
  });

  test('Add transaction is disabled with no accounts', async () => {
    m.listAccounts.mockResolvedValue([]);
    renderPage();
    await waitFor(() => expect(m.listAccounts).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add transaction' })).toBeDisabled());
  });
});
