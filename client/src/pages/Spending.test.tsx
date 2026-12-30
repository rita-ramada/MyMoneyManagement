import type { SpendingSummary } from '@mmm/shared/src/types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { useLocation } from 'react-router-dom';
import { pickOption, renderWithProviders } from '../test-utils';
import { api } from '../api';
import { formatEuros } from '../format';
import Spending, { sinceFirstData } from './Spending';

vi.mock('../api', async (orig) => {
  const real = await orig<typeof import('../api')>();
  return { ...real, api: Object.fromEntries(Object.keys(real.api).map((k) => [k, vi.fn()])) };
});
const m = api as unknown as Record<string, ReturnType<typeof vi.fn>>;

const norm = (s: string | null) => (s ?? '').replace(/\s/g, ' ');

const report = (p: Partial<SpendingSummary> = {}): SpendingSummary => ({
  month: '2026-11',
  byCategory: [
    { categoryId: 1, name: 'Groceries', cents: 32000, prevCents: 25000 },
    { categoryId: 2, name: 'Travel', cents: 15000, prevCents: 0 },
  ],
  totalExpenseCents: 47000, totalIncomeCents: 210000, investedCents: 20000, uncategorizedCount: 3,
  paidCents: 48000, topMerchants: [{ merchantKey: 'CONTINENTE LISBOA', cents: 18000, count: 4 }],
  last12: [{ month: '2026-11', incomeCents: 210000, expenseCents: 47000, netCents: 163000 }],
  ...p,
});

function renderPage(route = '/spending') {
  return renderWithProviders(<Spending />, { route });
}

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  // The page header's notifications bell queries these.
  m.listTransactions.mockResolvedValue({ rows: [], total: 0 });
  m.listAccounts.mockResolvedValue([]);
  m.listAccounts.mockResolvedValue([]);
});

describe('Spending dashboard', () => {
  test('tiles show the formatted totals', async () => {
    m.spendingReport.mockResolvedValue(report());
    renderPage();
    expect(norm((await screen.findByTestId('tile-expenses')).textContent)).toContain(norm(formatEuros(47000)));
    expect(norm((screen.getByTestId('tile-income')).textContent)).toContain(norm(formatEuros(210000)));
    expect(norm((screen.getByTestId('tile-net')).textContent)).toContain(norm(formatEuros(163000)));
    expect(norm((screen.getByTestId('tile-invested')).textContent)).toContain(norm(formatEuros(20000)));
  });

  test('a category with no spend last month shows "new" instead of a percentage', async () => {
    m.spendingReport.mockResolvedValue(report());
    renderPage();
    expect(await screen.findByTestId('delta-Travel')).toHaveTextContent('new');
    expect(screen.getByTestId('delta-Groceries')).toHaveTextContent('▲ 28%');
  });

  test('links to uncategorized transactions for the month, hidden when there are none', async () => {
    m.spendingReport.mockResolvedValue(report());
    const { unmount } = renderPage();
    const link = await screen.findByRole('link', { name: /3 uncategorized/ });
    expect(link).toHaveAttribute('href', '/transactions?categoryId=none&month=2026-11');
    unmount();

    m.spendingReport.mockResolvedValue(report({ uncategorizedCount: 0 }));
    renderPage();
    await screen.findByTestId('tile-expenses');
    expect(screen.queryByRole('link', { name: /uncategorized/ })).not.toBeInTheDocument();
  });

  test('a negative net is shown in red, a positive one in blue', async () => {
    m.spendingReport.mockResolvedValue(report({ totalIncomeCents: 1000, totalExpenseCents: 15228 }));
    const { unmount } = renderPage();
    const net = await screen.findByTestId('tile-net');
    expect(within(net).getByText(/142,28/)).toHaveStyle({ color: 'var(--mm-neg)' });
    unmount();

    m.spendingReport.mockResolvedValue(report());
    renderPage();
    expect(within(await screen.findByTestId('tile-net')).getByText(/1\D?630,00/)).toHaveStyle({ color: 'var(--mm-pos)' });
  });

  test('the biggest category has the accent color, the others the main one', async () => {
    m.spendingReport.mockResolvedValue(report());
    renderPage();
    expect(await screen.findByTestId('bar-Groceries')).toHaveStyle({ background: 'var(--mm-chart-accent)' });
    expect(screen.getByTestId('bar-Travel')).toHaveStyle({ background: 'var(--mm-chart-main)' });
  });

  test('with nothing to compare against, no category is tagged "new"', async () => {
    m.spendingReport.mockResolvedValue(report({ byCategory: [{ categoryId: 1, name: 'Groceries', cents: 32000, prevCents: 0 }] }));
    renderPage();
    await screen.findByTestId('bar-Groceries');
    expect(screen.queryByTestId('delta-Groceries')).not.toBeInTheDocument();
    expect(screen.getByText(/No spending in October 2026 to compare with/)).toBeInTheDocument();
  });

  test('the categories are see-through, the rest is solid', async () => {
    m.spendingReport.mockResolvedValue(report());
    renderPage();
    expect((await screen.findByText('Expenses by category')).closest('.mantine-Card-root')).toHaveClass('glass');
    expect(screen.getByRole('group', { name: 'Filters' })).not.toHaveClass('glass');
    expect(screen.getByText('Top merchants').closest('.mantine-Card-root')).not.toHaveClass('glass');
  });

  test('the month is shown in English and picking another one reloads the report', async () => {
    m.spendingReport.mockResolvedValue(report());
    renderPage();
    const user = userEvent.setup();
    const picker = screen.getByLabelText(/^Month: /);
    await waitFor(() => expect(picker).toHaveTextContent('November 2026'));
    await user.click(picker);
    await user.click(await screen.findByRole('button', { name: 'Aug' }));
    await waitFor(() => expect(m.spendingReport).toHaveBeenLastCalledWith('2026-08', undefined));
  });

  test('one month with data becomes bars; two or more a chart', async () => {
    const empty = { month: '2026-10', incomeCents: 0, expenseCents: 0, netCents: 0 };
    const nov = report().last12[0];
    m.spendingReport.mockResolvedValue(report({ last12: [empty, nov] }));
    const { unmount } = renderPage();
    expect(await screen.findByTestId('single-month')).toHaveTextContent('November 2026');
    unmount();

    m.spendingReport.mockResolvedValue(report({ last12: [{ ...empty, expenseCents: 500, netCents: -500 }, nov] }));
    renderPage();
    await screen.findByTestId('tile-expenses');
    expect(screen.queryByTestId('single-month')).not.toBeInTheDocument();
    expect(document.querySelector('.recharts-responsive-container')).toBeInTheDocument();
  });

  test('the history starts at the first month with data and keeps later gaps', () => {
    const p = (month: string, expenseCents: number) => ({ month, incomeCents: 0, expenseCents, netCents: -expenseCents });
    expect(sinceFirstData([p('2026-08', 0), p('2026-09', 5), p('2026-10', 0), p('2026-11', 7)]).map((x) => x.month))
      .toEqual(['2026-09', '2026-10', '2026-11']);
  });
});

describe('month and account in the address', () => {
  const Address = () => <output data-testid="address">{useLocation().search}</output>;
  beforeEach(() => {
    m.spendingReport.mockResolvedValue(report());
    m.listAccounts.mockResolvedValue([{ id: 2, name: 'Savings', bankProfileId: null, openingBalanceCents: 0, openingBalanceDate: '2026-01-01' }]);
  });

  test('are read from it, so Back and reload restore them', async () => {
    renderPage('/spending?month=2026-08&accountId=2');
    await waitFor(() => expect(m.spendingReport).toHaveBeenCalledWith('2026-08', 2));
    await waitFor(() => expect(screen.getByLabelText('Account', { selector: 'input' })).toHaveValue('Savings'));
  });

  test('are written to it when picked, keeping each other', async () => {
    renderWithProviders(<><Spending /><Address /></>, { route: '/spending?month=2026-08' });
    await screen.findByTestId('tile-expenses');
    await pickOption('Account', 'Savings');
    expect(screen.getByTestId('address')).toHaveTextContent('?month=2026-08&accountId=2');
  });

  test('nonsense in it is ignored', async () => {
    renderPage('/spending?month=soon&accountId=x');
    await waitFor(() => expect(m.spendingReport).toHaveBeenCalledWith(undefined, undefined));
  });
});

test('income and expenses over time can also be read as a table', async () => {
  const oct = { month: '2026-10', incomeCents: 100, expenseCents: 500, netCents: -400 };
  m.spendingReport.mockResolvedValue(report({ last12: [oct, report().last12[0]] }));
  renderPage();
  const table = await screen.findByRole('table', { name: 'Income vs expenses, last 12 months' });
  expect(within(table).getAllByRole('row')[1]).toHaveTextContent(/October 2026.*1,00.*5,00.*-4,00/);
});
