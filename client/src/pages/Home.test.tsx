import type { SpendingSummary, Transaction } from '@mmm/shared/src/types';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { api, type NetWorthPoint } from '../api';
import { formatEuros } from '../format';
import { renderWithProviders } from '../test-utils';
import Home from './Home';

vi.mock('../api', async (orig) => {
  const real = await orig<typeof import('../api')>();
  return { ...real, api: Object.fromEntries(Object.keys(real.api).map((k) => [k, vi.fn()])) };
});
const m = api as unknown as Record<string, ReturnType<typeof vi.fn>>;
const norm = (s: string | null) => (s ?? '').replace(/\s/g, ' ');

const point = (month: string, totalCents: number): NetWorthPoint => ({ month, bankCents: totalCents, investmentsCents: 0, totalCents });

const report = (p: Partial<SpendingSummary> = {}): SpendingSummary => ({
  month: '2026-11',
  byCategory: [
    { categoryId: 1, name: 'Groceries', cents: 32000, prevCents: 25000 },
    { categoryId: 2, name: 'Travel', cents: 15000, prevCents: 0 },
  ],
  totalExpenseCents: 47000, totalIncomeCents: 210000, investedCents: 20000, uncategorizedCount: 0,
  topMerchants: [], last12: [],
  ...p,
});
// Realistic: the server keeps last month's categories with cents 0 (server/src/reports/spending.ts).
const emptyReport = (month: string) => report({
  month, totalExpenseCents: 0, totalIncomeCents: 0, investedCents: 0,
  byCategory: [{ categoryId: 1, name: 'Groceries', cents: 0, prevCents: 25000 }],
});

let nextId = 1;
const tx = (p: Partial<Transaction> = {}): Transaction => ({
  id: nextId++, accountId: 1, date: '2026-11-20', description: 'Shop', merchantKey: 'SHOP', amountCents: -100,
  categoryId: 1, categorySource: 'manual', origin: 'import', importBatchId: 1, dedupeHash: String(nextId), ...p,
});

function renderHome() {
  return renderWithProviders(
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/import" element={<p>IMPORT PAGE</p>} />
    </Routes>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-29T12:00:00'));
  for (const f of Object.values(m)) f.mockReset();
  m.listAccounts.mockResolvedValue([{ id: 1, name: 'Santander', bankProfileId: 1, openingBalanceCents: 0, openingBalanceDate: '2026-01-01' }]);
  m.listTransactions.mockResolvedValue({ rows: [], total: 0 });
  m.netWorth.mockResolvedValue([point('2026-10', 1809500), point('2026-11', 1852900)]);
  m.spendingReport.mockResolvedValue(report());
});
afterEach(() => vi.useRealTimers());

describe('Home — net worth', () => {
  test('two months: badge with % and €, and a sparkline', async () => {
    renderHome();
    const badge = await screen.findByText(/vs October/);
    expect(norm(badge.textContent)).toMatch(/^▲ 2,4% · \+434,00 € vs October$/);
    expect(screen.getByTestId('sparkline')).toBeInTheDocument();
  });

  test('the card is a link whose name includes the amounts', async () => {
    renderHome();
    const card = await screen.findByRole('link', { name: /Net worth/ });
    expect(card).toHaveAttribute('href', '/net-worth');
    expect(card).toHaveAccessibleName(/18\D?529,00/);
  });

  test('one month: no badge, no sparkline, explains the trend', async () => {
    m.netWorth.mockResolvedValue([point('2026-11', 1852900)]);
    renderHome();
    expect(await screen.findByText("The trend appears once there's a second month.")).toBeInTheDocument();
    expect(screen.queryByText(/vs /)).toBeNull();
    expect(screen.queryByTestId('sparkline')).toBeNull();
  });

  test('previous month at 0: badge without a percentage', async () => {
    m.netWorth.mockResolvedValue([point('2026-10', 0), point('2026-11', 50000)]);
    renderHome();
    const badge = await screen.findByText(/vs October/);
    expect(badge.textContent).not.toContain('%');
    expect(norm(badge.textContent)).toContain(norm(`+${formatEuros(50000)}`));
  });
});

describe('Home — this month', () => {
  test('its card is see-through, the others are solid', async () => {
    renderHome();
    expect((await screen.findByText('This month')).closest('.mantine-Card-root')).toHaveClass('glass');
    expect((await screen.findByTestId('split-bar')).closest('.mantine-Card-root')).not.toHaveClass('glass');
    expect(screen.getByText('Recent').closest('.mantine-Card-root')).not.toHaveClass('glass');
  });

  test('shows the month, totals and categories in order', async () => {
    renderHome();
    expect(await screen.findByText('November 2026')).toBeInTheDocument();
    expect(await screen.findByText(norm(formatEuros(47000)))).toBeInTheDocument();
    expect(m.spendingReport).toHaveBeenCalledWith('2026-11', undefined);
    const groceries = screen.getByText('Groceries');
    const travel = screen.getByText('Travel');
    expect(groceries.compareDocumentPosition(travel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('categories with no spending this month (0 or net refund) are left out', async () => {
    m.spendingReport.mockResolvedValue(report({
      byCategory: [
        { categoryId: 1, name: 'Groceries', cents: 32000, prevCents: 25000 },
        { categoryId: 3, name: 'Old only', cents: 0, prevCents: 9000 },
        { categoryId: 4, name: 'Refunded', cents: -2000, prevCents: 5000 },
      ],
    }));
    renderHome();
    expect(await screen.findByText('Groceries')).toBeInTheDocument();
    expect(screen.queryByText('Old only')).toBeNull();
    expect(screen.queryByText('Refunded')).toBeNull();
  });

  test('empty current month offers the latest month with data', async () => {
    m.spendingReport.mockImplementation(async (month: string) => (month === '2026-11' ? emptyReport('2026-11') : report({ month })));
    m.listTransactions.mockResolvedValue({ rows: [tx({ date: '2026-08-29' })], total: 1 });
    renderHome();
    expect(await screen.findByText('No transactions in November 2026 yet.')).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Show August 2026 instead' }));
    await waitFor(() => expect(m.spendingReport).toHaveBeenCalledWith('2026-08', undefined));
    expect(await screen.findByText('August 2026')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '← Back to November 2026' }));
    expect(await screen.findByText('No transactions in November 2026 yet.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Back to/ })).toBeNull();
  });
});

describe('Home — recent and actions', () => {
  test('asks for 6 recent rows and shows them with signed amounts', async () => {
    const rows = [tx({ description: 'Salary', amountCents: 500 }), ...Array.from({ length: 5 }, (_, i) => tx({ description: `Row ${i}` }))];
    m.listTransactions.mockResolvedValue({ rows, total: 80 });
    renderHome();
    expect(await screen.findByText('Salary')).toBeInTheDocument();
    expect(screen.getByText(norm(`+${formatEuros(500)}`))).toBeInTheDocument();
    expect(screen.getByText('Row 4')).toBeInTheDocument();
    expect(m.listTransactions).toHaveBeenCalledWith({}, { pageSize: 6 });
    // Home and its bell only ever ask for small pages.
    for (const [, paging] of m.listTransactions.mock.calls) expect(paging?.pageSize).toBeLessThanOrEqual(6);
  });

  test('"+ Import CSV" goes to the import page', async () => {
    renderHome();
    await userEvent.click(screen.getByRole('button', { name: '+ Import CSV' }));
    expect(await screen.findByText('IMPORT PAGE')).toBeInTheDocument();
  });
});
