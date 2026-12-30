import type { Account, Category, Transaction } from '@mmm/shared/src/types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api';
import { formatEuros } from '../format';
import { renderWithProviders } from '../test-utils';
import { PHONE_QUERY } from '../ui/breakpoints';
import Transactions from './Transactions';

vi.mock('../api', async (orig) => {
  const real = await orig<typeof import('../api')>();
  return { ...real, api: Object.fromEntries(Object.keys(real.api).map((k) => [k, vi.fn()])) };
});
const m = api as unknown as Record<string, ReturnType<typeof vi.fn>>;
const norm = (s: string | null) => (s ?? '').replace(/\s/g, ' ');
const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

const santander: Account = { id: 1, name: 'Santander', bankProfileId: 1, openingBalanceCents: 0, openingBalanceDate: '2026-01-01' };
const categories: Category[] = [{ id: 1, name: 'Groceries', kind: 'expense', icon: null }, { id: 2, name: 'Salary', kind: 'income', icon: null }];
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
  m.listTransactions.mockResolvedValue({ rows, total: rows.length });
  m.updateTransaction.mockResolvedValue(rows[0]);
  m.deleteTransaction.mockResolvedValue(undefined);
});

describe('Transactions — locked page', () => {
  test('the filters are one see-through bar, each named for screen readers', async () => {
    renderPage();
    await screen.findByText('Mindpoint');
    const bar = screen.getByRole('group', { name: 'Filters' });
    expect(bar).toHaveClass('glass');
    for (const name of ['Account', 'Category']) expect(within(bar).getByRole('textbox', { name })).toBeInTheDocument();
    expect(within(bar).getByLabelText('Month: Any month')).toBeInTheDocument();
    expect(within(bar).getByLabelText('Search')).toBeInTheDocument();
  });

  test('locked by default', async () => {
    renderPage();
    expect(await screen.findByText('Mindpoint')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getByText('Groceries')).toBeInTheDocument();
    expect(screen.queryAllByLabelText(/Category for/, { selector: 'input' })).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Delete Mindpoint' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  test('still locked when opened from the bell', async () => {
    renderPage('/transactions?categoryId=none');
    expect(await screen.findByText('Refund')).toBeInTheDocument();
    expect(screen.queryAllByLabelText(/Category for/, { selector: 'input' })).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Delete Refund' })).toBeNull();
  });

  test('top bar order: Export CSV, Add transaction, Edit, then the bell', async () => {
    renderPage();
    await screen.findByText('Mindpoint');
    const exp = screen.getByRole('link', { name: 'Export CSV' });
    const add = screen.getByRole('button', { name: 'Add transaction' });
    const edit = screen.getByRole('button', { name: 'Edit' });
    const bell = screen.getByRole('button', { name: /^Notifications/ });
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

describe('Transactions — edit mode', () => {
  const pickOption = async (inputLabel: string, option: string) => {
    await userEvent.click(screen.getByLabelText(inputLabel, { selector: 'input' }));
    await userEvent.click(await screen.findByRole('option', { name: option }));
  };

  test('Edit toggles edit mode and Done turns it off', async () => {
    renderPage();
    await screen.findByText('Mindpoint');
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getAllByLabelText(/Category for/, { selector: 'input' })).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Edit Mindpoint' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete Mindpoint' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryAllByLabelText(/Category for/, { selector: 'input' })).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Delete Mindpoint' })).toBeNull();
  });

  test('recategorize in edit mode', async () => {
    renderPage();
    await screen.findByText('Mindpoint');
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await pickOption('Category for Mindpoint', 'Salary');
    await waitFor(() => expect(m.updateTransaction).toHaveBeenCalledWith(11, { categoryId: 2 }));
  });

  test('an uncategorized row shows Uncategorized and can be categorized', async () => {
    renderPage();
    await screen.findByText('Refund');
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByLabelText('Category for Refund', { selector: 'input' })).toHaveValue('Uncategorized');
    await pickOption('Category for Refund', 'Groceries');
    await waitFor(() => expect(m.updateTransaction).toHaveBeenCalledWith(12, { categoryId: 1 }));
  });

  test('"Create rule from this" starts from the row', async () => {
    m.createRule.mockResolvedValue({ id: 1, matchType: 'contains', merchantKey: 'X', categoryId: 1, createdAt: '', applicable: 0 });
    renderPage();
    await screen.findByText('Mindpoint');
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await userEvent.click(screen.getByRole('button', { name: 'Create rule from Mindpoint' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add rule' });
    expect(within(dialog).getByRole('textbox', { name: 'Text' })).toHaveValue('X');
    expect(within(dialog).getByRole('textbox', { name: 'Category' })).toHaveValue('Groceries');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save rule' }));
    await waitFor(() => expect(m.createRule).toHaveBeenCalledWith({ matchType: 'contains', text: 'X', categoryId: 1 }));
  });

  test('delete asks first', async () => {
    renderPage();
    await screen.findByText('Mindpoint');
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete Mindpoint' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete "Mindpoint"?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(m.deleteTransaction).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete Mindpoint' }));
    const again = await screen.findByRole('dialog', { name: 'Delete "Mindpoint"?' });
    await userEvent.click(within(again).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(m.deleteTransaction).toHaveBeenCalledWith(11));
  });
});

describe('Transactions — add and edit form', () => {
  test('Add transaction opens a modal with the form', async () => {
    renderPage();
    await screen.findByText('Mindpoint');
    await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add transaction' });
    expect(within(dialog).getByRole('textbox', { name: 'Description' })).toHaveValue('');
  });

  test('a half-filled transaction is not lost by leaving the form', async () => {
    m.suggestCategory.mockResolvedValue({ categoryId: null });
    renderPage();
    await screen.findByText('Mindpoint');
    await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }));
    await userEvent.type(await screen.findByRole('textbox', { name: 'Description' }), 'Lunch');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Keep editing' }));
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveValue('Lunch');
  });

  test('editing a row opens the modal with that row', async () => {
    renderPage();
    await screen.findByText('Mindpoint');
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await userEvent.click(screen.getByRole('button', { name: 'Edit Mindpoint' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit transaction' });
    expect(within(dialog).getByRole('textbox', { name: 'Description' })).toHaveValue('Mindpoint');
  });
});

describe('Transactions — filtering', () => {
  test('typing in Search sends one search after you pause, not one per letter', async () => {
    renderPage();
    await screen.findByText('Mindpoint');
    await userEvent.type(screen.getByLabelText('Search'), 'shop');
    await waitFor(() => expect(m.listTransactions).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'shop' }), expect.anything()));
    const searched = m.listTransactions.mock.calls.map(([f]) => f?.q).filter(Boolean);
    expect(searched).toEqual(['shop']);
    expect(screen.getByLabelText('Search')).toHaveValue('shop');
  });

  test('the table stays on screen while a new filter loads (no blink on each keystroke)', async () => {
    renderPage();
    await screen.findByText('Mindpoint');
    m.listTransactions.mockImplementation(() => new Promise(() => {})); // next load never finishes
    await userEvent.type(screen.getByLabelText('Search'), 'm');
    await waitFor(() => expect(m.listTransactions).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'm' }), expect.anything()));
    expect(screen.getByText('Mindpoint')).toBeInTheDocument();
  });
});

describe('Transactions — paging', () => {
  const totalOf = (total: number) => m.listTransactions.mockImplementation(async () => ({ rows, total }));
  const lastPaging = () => m.listTransactions.mock.calls.at(-1)?.[1];
  const label = (text: string) => screen.findByText((_, el) => el?.tagName === 'P' && norm(el.textContent) === text);

  test('shows the range label and pages', async () => {
    totalOf(120);
    renderPage();
    expect(await label('Showing 1–50 of 120')).toBeInTheDocument();
    expect(lastPaging()).toEqual({ page: 1, pageSize: 50 });
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await waitFor(() => expect(lastPaging()).toEqual({ page: 2, pageSize: 50 }));
    expect(await label('Showing 51–100 of 120')).toBeInTheDocument();
  });

  test('page and size come from the URL', async () => {
    totalOf(120);
    renderPage('/transactions?page=3&size=25');
    expect(await label('Showing 51–75 of 120')).toBeInTheDocument();
    expect(lastPaging()).toEqual({ page: 3, pageSize: 25 });
  });

  test('10 rows per page is an option', async () => {
    totalOf(120);
    renderPage('/transactions?size=10&page=2');
    expect(await label('Showing 11–20 of 120')).toBeInTheDocument();
    expect(lastPaging()).toEqual({ page: 2, pageSize: 10 });
    await userEvent.click(screen.getByLabelText('Rows', { selector: 'input' }));
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['10', '25', '50', '100']);
  });

  test('big totals are grouped with a space', async () => {
    totalOf(1234);
    renderPage();
    expect(await label('Showing 1–50 of 1 234')).toBeInTheDocument();
  });

  test('bad paging params fall back to defaults', async () => {
    totalOf(120);
    renderPage('/transactions?page=abc&size=7');
    await screen.findByText('Mindpoint');
    expect(lastPaging()).toEqual({ page: 1, pageSize: 50 });
  });

  test('changing a filter or the size goes back to page 1', async () => {
    totalOf(500);
    renderPage('/transactions?page=3');
    await screen.findByText('Mindpoint');
    expect(lastPaging()).toEqual({ page: 3, pageSize: 50 });
    await userEvent.type(screen.getByLabelText('Search'), 'shop');
    await waitFor(() => expect(m.listTransactions).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'shop' }), { page: 1, pageSize: 50 }));

    await userEvent.click(screen.getByRole('button', { name: '3' }));
    await waitFor(() => expect(lastPaging()).toEqual({ page: 3, pageSize: 50 }));
    await userEvent.click(screen.getByLabelText('Rows', { selector: 'input' }));
    await userEvent.click(await screen.findByRole('option', { name: '100' }));
    await waitFor(() => expect(lastPaging()).toEqual({ page: 1, pageSize: 100 }));
  });

  test('edit mode survives paging', async () => {
    totalOf(120);
    renderPage();
    await screen.findByText('Mindpoint');
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await waitFor(() => expect(lastPaging()).toEqual({ page: 2, pageSize: 50 }));
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument();
    expect(screen.getAllByLabelText(/Category for/, { selector: 'input' }).length).toBeGreaterThan(0);
  });

  test('an emptied last page steps back to the new last page', async () => {
    m.listTransactions.mockImplementation(async (_f: unknown, p: { page: number }) =>
      (p.page === 3 ? { rows: [], total: 100 } : { rows, total: 100 }));
    renderPage('/transactions?page=3');
    await waitFor(() => expect(lastPaging()).toEqual({ page: 2, pageSize: 50 }));
    expect(await screen.findByText('Mindpoint')).toBeInTheDocument();
  });

  test('stepping back never flashes the "no matches" message', async () => {
    m.listTransactions.mockImplementation((_f: unknown, p: { page: number }) =>
      (p.page === 2 ? Promise.resolve({ rows: [], total: 50 }) : new Promise(() => {}))); // page 1 still loading
    renderPage('/transactions?page=2');
    await waitFor(() => expect(lastPaging()).toEqual({ page: 1, pageSize: 50 }));
    expect(screen.queryByText('No transactions match these filters.')).toBeNull();
  });

  test('export ignores paging', async () => {
    totalOf(120);
    renderPage('/transactions?page=2&size=25&month=2026-08');
    await screen.findByText('Mindpoint');
    const href = screen.getByRole('link', { name: 'Export CSV' }).getAttribute('href') ?? '';
    expect(href).toContain('month=2026-08');
    expect(href).not.toMatch(/page|size/i);
  });

  test('no pager when there are no rows', async () => {
    m.listTransactions.mockResolvedValue({ rows: [], total: 0 });
    renderPage();
    expect(await screen.findByText('No transactions match these filters.')).toBeInTheDocument();
    expect(screen.queryByText(/^Showing/)).toBeNull();
  });
});

describe('Transactions — on a phone', () => {
  const original = window.matchMedia;
  beforeEach(() => {
    window.matchMedia = ((q: string) => ({ ...original(q), matches: q === PHONE_QUERY })) as typeof window.matchMedia;
  });
  afterEach(() => { window.matchMedia = original; });
  const item = async (text: string) => (await screen.findByText(text)).closest('li')!;

  test('every row shows its amount and category, without a table', async () => {
    renderPage();
    const li = await item('Mindpoint');
    expect(li).toHaveTextContent('Groceries');
    expect(norm(li.textContent)).toContain(norm(formatEuros(-4800)));
    expect(li).not.toHaveTextContent('Santander'); // a single account says nothing new
    expect(screen.queryByRole('table')).toBeNull();
  });

  test('with two accounts each row names its account', async () => {
    m.listAccounts.mockResolvedValue([santander, { ...santander, id: 2, name: 'Savings' }]);
    renderPage();
    const li = await item('Mindpoint');
    await waitFor(() => expect(li).toHaveTextContent('10 Aug 2026 · Santander'));
  });

  test('edit mode offers the category and the same buttons', async () => {
    renderPage();
    await item('Mindpoint');
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const li = within(await item('Mindpoint'));
    expect(li.getByRole('textbox', { name: 'Category for Mindpoint' })).toHaveValue('Groceries');
    for (const name of ['Edit Mindpoint', 'Create rule from Mindpoint', 'Delete Mindpoint']) {
      expect(li.getByRole('button', { name })).toBeInTheDocument();
    }
  });
});

test('changing page or rows per page goes back to the top of the list', async () => {
  const scroll = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
  m.listTransactions.mockResolvedValue({ rows, total: 120 });
  renderPage();
  await userEvent.click(await screen.findByRole('button', { name: '2' }));
  const card = screen.getByText('Mindpoint').closest('.mantine-Card-root');
  await waitFor(() => expect(scroll.mock.contexts).toContain(card));
  scroll.mockRestore();
});

test('the pager arrows have names', async () => {
  m.listTransactions.mockResolvedValue({ rows, total: 120 });
  renderPage();
  expect(await screen.findByRole('button', { name: 'Next page' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
});
