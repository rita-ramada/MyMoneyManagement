import type { SpendingSummary, Transaction } from '@mmm/shared/src/types';
import { screen, waitFor, within } from '@testing-library/react';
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
  paidCents: 0, topMerchants: [], last12: [],
  ...p,
});
// Realistic: the server keeps last month's categories with cents 0 (server/src/reports/spending.ts).
const emptyReport = (month: string) => report({
  month, totalExpenseCents: 0, totalIncomeCents: 0, investedCents: 0,
  byCategory: [{ categoryId: 1, name: 'Groceries', cents: 0, prevCents: 25000 }],
});

/** The report's last two months: spent before, spent now. */
const history = (before: number, now: number) => [before, now].map((expenseCents, i) => ({ month: `2026-0${i + 1}`, incomeCents: 0, expenseCents, netCents: -expenseCents }));
/** Every month has the same report, except these. */
const byMonth = (reports: Record<string, SpendingSummary>) => m.spendingReport.mockImplementation(async (month: string) => reports[month] ?? report({ month }));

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
  m.listCategories.mockResolvedValue([{ id: 1, name: 'Groceries', kind: 'expense', icon: 'cart' }]);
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

  test('the line has the last 12 months, with their names', async () => {
    m.netWorth.mockResolvedValue(Array.from({ length: 15 }, (_, i) => point(i < 4 ? `2025-${String(i + 9).padStart(2, '0')}` : `2026-${String(i - 3).padStart(2, '0')}`, 1000 * i)));
    renderHome();
    const names = await screen.findByTestId('trend-months');
    expect([...names.children].map((c) => c.textContent)).toEqual(['Jan', 'Mar', 'May', 'Jul', 'Sept', 'Nov']);
    expect(screen.getByTestId('sparkline').querySelectorAll('path')[1].getAttribute('d')!.match(/[ML]/g)).toHaveLength(12);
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

describe('Home — spent', () => {
  const months = () => within(screen.getByRole('group', { name: 'Month' })).getAllByRole('button');
  const spentCard = async () => (await screen.findByText(/^You spent in/)).closest<HTMLElement>('.mantine-Card-root')!;
  const text = async () => norm((await spentCard()).textContent);

  test('the last four months can be chosen, this one is', async () => {
    renderHome();
    await spentCard();
    months().forEach((b, i) => expect(b).toHaveAccessibleName(['August 2026', 'September 2026', 'October 2026', 'November 2026'][i]));
    expect(months().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false', 'true']);
  });

  test('the month that is not over is not compared, only told where the last one ended', async () => {
    m.spendingReport.mockResolvedValue(report({ last12: history(51230, 47000) }));
    renderHome();
    expect(await text()).toMatch(/You spent in November470,00 €so far; October ended at 512,30 €/);
    expect(await text()).toMatch(/Income2 ?100,00 €/);
    expect(await text()).toMatch(/Invested200,00 €/);
  });

  test('nothing spent last month: only "so far"', async () => {
    m.spendingReport.mockResolvedValue(report({ last12: history(0, 47000) }));
    renderHome();
    expect(await text()).toContain('so far');
    expect(await text()).not.toContain('ended at');
  });

  test.each([
    [51593, 47000, '▼ 8,9% less than September'], [40000, 47000, '▲ 17,5% more than September'],
    [47000, 47000, 'the same as September'], [4700100, 4700000, 'about the same as September'],
  ])('a finished month, %i then %i: %s', async (before, now, sentence) => {
    byMonth({ '2026-10': report({ month: '2026-10', totalExpenseCents: now, last12: history(before, now) }) });
    renderHome();
    await spentCard();
    await userEvent.click(screen.getByRole('button', { name: 'October 2026' }));
    expect(await screen.findByText('You spent in October')).toBeInTheDocument();
    expect(await screen.findByText(sentence)).toBeInTheDocument();
  });

  test('a finished month after an empty one is not compared', async () => {
    byMonth({ '2026-10': report({ month: '2026-10', last12: history(0, 47000) }) });
    renderHome();
    await spentCard();
    await userEvent.click(screen.getByRole('button', { name: 'October 2026' }));
    await screen.findByText('You spent in October');
    expect(await text()).not.toMatch(/than|same|so far/);
  });

  test('while another month loads, the title and the figures still belong together', async () => {
    let arrive: (r: SpendingSummary) => void = () => {};
    m.spendingReport.mockImplementation((month: string) => (month === '2026-11' ? Promise.resolve(report()) : new Promise((r) => { arrive = r; })));
    renderHome();
    await spentCard();
    await userEvent.click(screen.getByRole('button', { name: 'October 2026' }));
    expect(screen.getByRole('button', { name: 'October 2026' })).toHaveAttribute('aria-pressed', 'true');
    expect(await text()).toMatch(/You spent in November470,00 €/);
    arrive(report({ month: '2026-10', totalExpenseCents: 99900 }));
    expect(await screen.findByText('You spent in October')).toBeInTheDocument();
    expect(await text()).toContain('999,00 €');
  });

  test('a month that fails to load says so, and the others can still be chosen', async () => {
    m.spendingReport.mockImplementation(async (month: string) => { if (month === '2026-10') throw new Error('Disk is full'); return report({ month }); });
    renderHome();
    await spentCard();
    await userEvent.click(screen.getByRole('button', { name: 'October 2026' }));
    expect(await screen.findByText('Disk is full')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'November 2026' }));
    expect(await screen.findByText('You spent in November')).toBeInTheDocument();
  });

  test('an empty month offers the latest one with data, even if older than the four', async () => {
    byMonth({ '2026-11': emptyReport('2026-11'), '2025-12': report({ month: '2025-12' }) });
    m.listTransactions.mockResolvedValue({ rows: [tx({ date: '2025-12-29' })], total: 1 });
    renderHome();
    expect(await screen.findByText('No transactions in November 2026 yet.')).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Show December 2025 instead' }));
    expect(await screen.findByText('You spent in December 2025')).toBeInTheDocument();
    expect(months()[3]).toHaveAccessibleName('December 2025');
    // The four stay where they are when one of them is chosen.
    await userEvent.click(months()[0]);
    expect(await screen.findByText('You spent in September 2025')).toBeInTheDocument();
    expect(months()[0]).toHaveAttribute('aria-pressed', 'true');
    expect(months()[3]).toHaveAccessibleName('December 2025');
    await userEvent.click(screen.getByRole('button', { name: '← Back to November 2026' }));
    expect(await screen.findByText('No transactions in November 2026 yet.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Back to/ })).toBeNull();
  });
});

describe('Home — where it went', () => {
  const ringCard = async () => (await screen.findByRole('link', { name: 'See all spending' })).closest<HTMLElement>('.mantine-Card-root')!;

  test('see-through, with the biggest category in the middle and the month', async () => {
    renderHome();
    const card = await ringCard();
    expect(card).toHaveClass('glass');
    expect(within(card).getByText('November 2026')).toBeInTheDocument();
    expect(norm(within(card).getByTestId('ring').textContent)).toBe('Most went onGroceries68% of spending');
    expect((await screen.findByText(/^You spent in/)).closest('.mantine-Card-root')).not.toHaveClass('glass');
  });

  test('the change shows for a finished month, and the button opens that month', async () => {
    byMonth({ '2026-10': report({ month: '2026-10' }) });
    renderHome();
    const card = await ringCard();
    expect(card).not.toHaveTextContent('▲');
    expect(within(card).getByRole('link', { name: 'See all spending' })).toHaveAttribute('href', '/spending?month=2026-11');
    await userEvent.click(screen.getByRole('button', { name: 'October 2026' }));
    await waitFor(() => expect(within(card).getByRole('list')).toHaveTextContent('▲ 28%'));
    expect(within(card).getByRole('link', { name: 'See all spending' })).toHaveAttribute('href', '/spending?month=2026-10');
  });

  test('after a month without spending there is nothing to compare, so not every category is "new"', async () => {
    const byCategory = report().byCategory.map((c) => ({ ...c, prevCents: 0 }));
    byMonth({ '2026-10': report({ month: '2026-10', byCategory }) });
    renderHome();
    const card = await ringCard();
    await userEvent.click(screen.getByRole('button', { name: 'October 2026' }));
    await within(card).findByText('October 2026');
    expect(within(card).getByRole('list')).not.toHaveTextContent('new');
  });

  test('income but no spending: no ring', async () => {
    m.spendingReport.mockResolvedValue({ ...emptyReport('2026-11'), totalIncomeCents: 5000 });
    renderHome();
    expect(await screen.findByText('No spending in November 2026.')).toBeInTheDocument();
    expect(screen.queryByTestId('ring')).toBeNull();
  });

  test('read in the order spent, ring, net worth, recent', async () => {
    renderHome();
    const all = await Promise.all([screen.findByText(/^You spent in/), screen.findByText('Where it went'), screen.findByText('Net worth'), screen.findByText('Recent')]);
    all.slice(1).forEach((el, i) => expect(all[i].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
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

  test('each recent row has its day and category', async () => {
    m.listTransactions.mockResolvedValue({ rows: [tx({ description: 'Mercado' }), tx({ description: 'Mistery', categoryId: null })], total: 2 });
    renderHome();
    expect(await screen.findByText('20 Nov · Groceries')).toBeInTheDocument();
    expect(screen.getByText('20 Nov · Uncategorized')).toBeInTheDocument();
  });

  test('"+ Import CSV" goes to the import page', async () => {
    renderHome();
    await userEvent.click(screen.getByRole('button', { name: '+ Import CSV' }));
    expect(await screen.findByText('IMPORT PAGE')).toBeInTheDocument();
  });
});
