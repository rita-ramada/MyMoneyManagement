import type { SpendingSummary } from '@mmm/shared/src/types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useLocation } from 'react-router-dom';
import { pickOption, renderWithProviders } from '../test-utils';
import { api } from '../api';
import { PHONE_QUERY } from '../ui/breakpoints';
import Spending from './Spending';
import { MonthTooltip, sinceFirstData } from './spending/HistoryCard';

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

afterEach(() => { vi.useRealTimers(); });
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-29T12:00:00'));
  for (const f of Object.values(m)) f.mockReset();
  // The page header's notifications bell queries these.
  m.listTransactions.mockResolvedValue({ rows: [], total: 0 });
  m.listAccounts.mockResolvedValue([]);
  m.listCategories.mockResolvedValue([]);
});

const card = (title: string) => screen.getByRole('heading', { name: title }).closest<HTMLElement>('.mantine-Card-root')!;
const loaded = () => screen.findByRole('heading', { name: 'Top merchants' });
const text = (el: Element) => norm(el.textContent);

describe('top card', () => {
  test('income, net and invested', async () => {
    m.spendingReport.mockResolvedValue(report());
    renderPage();
    expect(text(await screen.findByTestId('figure-income'))).toBe('Income2100,00 €');
    expect(text(screen.getByTestId('figure-net'))).toBe('Net (saved)+1630,00 €');
    expect(text(screen.getByTestId('figure-invested'))).toBe('Invested200,00 €');
  });

  test('a negative net is shown in red, a positive one in blue', async () => {
    m.spendingReport.mockResolvedValue(report({ totalIncomeCents: 1000, totalExpenseCents: 15228 }));
    const { unmount } = renderPage();
    expect(within(await screen.findByTestId('figure-net')).getByText(/142,28/)).toHaveStyle({ color: 'var(--mm-neg)' });
    unmount();

    m.spendingReport.mockResolvedValue(report());
    renderPage();
    expect(within(await screen.findByTestId('figure-net')).getByText(/1\D?630,00/)).toHaveStyle({ color: 'var(--mm-pos)' });
  });

  test('links to uncategorized transactions for the month and account, hidden when there are none', async () => {
    m.spendingReport.mockResolvedValue(report());
    const { unmount } = renderPage();
    expect(await screen.findByRole('link', { name: /3 uncategorized/ })).toHaveAttribute('href', '/transactions?categoryId=none&month=2026-11');
    unmount();

    const second = renderPage('/spending?accountId=2');
    expect(await screen.findByRole('link', { name: /3 uncategorized/ })).toHaveAttribute('href', '/transactions?categoryId=none&month=2026-11&accountId=2');
    second.unmount();

    m.spendingReport.mockResolvedValue(report({ uncategorizedCount: 0 }));
    renderPage();
    await loaded();
    expect(screen.queryByRole('link', { name: /uncategorized/ })).not.toBeInTheDocument();
  });

  test('the last five months, the one shown pressed', async () => {
    m.spendingReport.mockResolvedValue(report());
    renderPage();
    await loaded();
    const months = within(screen.getByRole('group', { name: 'Month' })).getAllByRole('button');
    expect(months).toHaveLength(5);
    expect(months[0]).toHaveAccessibleName('July 2026');
    expect(months[4]).toHaveAccessibleName('November 2026');
    expect(months[4]).toHaveAttribute('aria-pressed', 'true');
  });

  test('the picker reaches older months, which then join the five', async () => {
    m.spendingReport.mockImplementation(async (month?: string) => report({ month: month ?? '2026-11' }));
    renderPage();
    const user = userEvent.setup();
    const picker = screen.getByLabelText(/^Month: /);
    await waitFor(() => expect(picker).toHaveTextContent('November 2026'));
    await user.click(picker);
    await user.click(await screen.findByRole('button', { name: 'Mar' }));
    await waitFor(() => expect(m.spendingReport).toHaveBeenLastCalledWith('2026-03', undefined));
    expect(screen.getByRole('button', { name: 'March 2026' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '← Back to November 2026' })).toBeInTheDocument();
  });

  test('when the report fails, the months and pickers stay', async () => {
    m.spendingReport.mockRejectedValue(new Error('boom'));
    renderPage();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'October 2026' })).toBeInTheDocument();
    expect(screen.getByLabelText('Account', { selector: 'input' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Where it went' })).not.toBeInTheDocument();
  });
});

describe('where it went', () => {
  const eight = Array.from({ length: 8 }, (_, i) => ({ categoryId: i + 1, name: `Cat ${i + 1}`, cents: 8000 - i * 1000, prevCents: 8000 }));
  const list = (name: string) => within(screen.getByRole('list', { name })).getAllByRole('listitem').map(text);

  test('see-through, the only one; with the total of a month that is not over', async () => {
    m.spendingReport.mockResolvedValue(report());
    renderPage();
    await loaded();
    expect(document.querySelectorAll('.glass')).toHaveLength(1);
    expect(card('Where it went')).toHaveClass('glass');
    expect(text(screen.getByTestId('ring'))).toBe('Spent so far470,00 €');
    // The drawing is hidden from screen readers, so they get the total as text.
    expect(norm(card('Where it went').textContent)).toContain('Spent in November 2026 so far: 470,00 €');
  });

  test('every category is listed, the small ones under "Everything else"', async () => {
    m.spendingReport.mockResolvedValue(report({ byCategory: eight }));
    renderPage();
    await loaded();
    expect(list('Spending by category')).toHaveLength(5);
    expect(list('Everything else').map((r) => r.slice(0, 5))).toEqual(['Cat 6', 'Cat 7', 'Cat 8']);
    expect(screen.getByText('Everything else · 17%')).toBeInTheDocument();
  });

  test('the change shows for a finished month only, and not when there is nothing to compare with', async () => {
    m.spendingReport.mockResolvedValue(report());
    const { unmount } = renderPage();
    await loaded();
    expect(list('Spending by category')).toEqual(['Groceries68%320,00 €', 'Travel32%150,00 €']);
    unmount();

    m.spendingReport.mockResolvedValue(report({ month: '2026-10' }));
    const second = renderPage('/spending?month=2026-10');
    await loaded();
    expect(list('Spending by category')).toEqual(['Groceries68% · ▲ 28%320,00 €', 'Travel32% · new150,00 €']);
    expect(text(screen.getByTestId('ring'))).toBe('Spent470,00 €');
    second.unmount();

    m.spendingReport.mockResolvedValue(report({ month: '2026-10', byCategory: report().byCategory.map((c) => ({ ...c, prevCents: 0 })) }));
    renderPage('/spending?month=2026-10');
    await loaded();
    expect(list('Spending by category')[0]).toBe('Groceries68%320,00 €');
  });

  test('refunded categories are listed apart', async () => {
    m.spendingReport.mockResolvedValue(report({ byCategory: [...report().byCategory, { categoryId: 3, name: 'Shopping', cents: -1500, prevCents: 0 }] }));
    renderPage();
    await loaded();
    expect(list('Without spending')).toEqual(['Shoppingrefunded-15,00 €']);
  });

  test('only refunds: no ring, but they are listed', async () => {
    m.spendingReport.mockResolvedValue(report({ totalExpenseCents: 0, byCategory: [{ categoryId: 3, name: 'Shopping', cents: -1500, prevCents: 0 }] }));
    renderPage();
    expect(await screen.findByText('No spending in November 2026.')).toBeInTheDocument();
    expect(screen.queryByTestId('ring')).not.toBeInTheDocument();
    expect(list('Without spending')).toHaveLength(1);
  });

  test("opens the month's transactions, of the same account", async () => {
    m.spendingReport.mockResolvedValue(report());
    const { unmount } = renderPage();
    expect(await screen.findByRole('link', { name: "See November's transactions" })).toHaveAttribute('href', '/transactions?month=2026-11');
    unmount();
    renderPage('/spending?accountId=2');
    expect(await screen.findByRole('link', { name: "See November's transactions" })).toHaveAttribute('href', '/transactions?month=2026-11&accountId=2');
  });
});

describe('income vs expenses', () => {
  const oct = { month: '2026-10', incomeCents: 100, expenseCents: 500, netCents: -400 };

  test('one month with data becomes bars; two or more a chart', async () => {
    const empty = { month: '2026-10', incomeCents: 0, expenseCents: 0, netCents: 0 };
    const nov = report().last12[0];
    m.spendingReport.mockResolvedValue(report({ last12: [empty, nov] }));
    const { unmount } = renderPage();
    expect(await screen.findByTestId('single-month')).toHaveTextContent('November 2026');
    unmount();

    m.spendingReport.mockResolvedValue(report({ last12: [oct, nov] }));
    renderPage();
    await loaded();
    expect(screen.queryByTestId('single-month')).not.toBeInTheDocument();
    expect(document.querySelector('.recharts-responsive-container')).toBeInTheDocument();
    expect(card('Income vs expenses')).toHaveTextContent('Up to November 2026');
  });

  test('the history starts at the first month with data and keeps later gaps', () => {
    const p = (month: string, expenseCents: number) => ({ month, incomeCents: 0, expenseCents, netCents: -expenseCents });
    expect(sinceFirstData([p('2026-08', 0), p('2026-09', 5), p('2026-10', 0), p('2026-11', 7)]).map((x) => x.month))
      .toEqual(['2026-09', '2026-10', '2026-11']);
  });

  test('can also be read as a table, with net', async () => {
    m.spendingReport.mockResolvedValue(report({ last12: [oct, report().last12[0]] }));
    renderPage();
    const table = await screen.findByRole('table', { name: 'Income vs expenses, up to November 2026' });
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent(/October 2026.*1,00.*5,00.*-4,00/);
  });

  test('pointing at a month tells its net too', () => {
    renderWithProviders(<MonthTooltip active payload={[{ payload: oct }]} />);
    expect(text(screen.getByTestId('month-tooltip'))).toBe('October 2026Income1,00 €Expenses5,00 €Net-4,00 €');
  });
});

test('top merchants with their share of everything paid', async () => {
  m.spendingReport.mockResolvedValue(report());
  renderPage();
  await loaded();
  const rows = within(card('Top merchants')).getAllByRole('row').map((r) => [...r.children].map(text));
  expect(rows).toEqual([['Merchant', 'Share', 'Payments', 'Spent'], ['CONTINENTE LISBOA', '38%', '4', '180,00 €']]);
});

test('at phone width the share and payments go under the merchant', async () => {
  const original = window.matchMedia;
  window.matchMedia = ((q: string) => ({ ...original(q), matches: q === PHONE_QUERY })) as typeof window.matchMedia;
  try {
    m.spendingReport.mockResolvedValue(report({ topMerchants: [...report().topMerchants, { merchantKey: 'CAFE', cents: 100, count: 1 }] }));
    renderPage();
    await loaded();
    const rows = within(card('Top merchants')).getAllByRole('row').map((r) => [...r.children].map(text));
    expect(rows).toEqual([['Merchant', 'Spent'], ['CONTINENTE LISBOA38% · 4 payments', '180,00 €'], ['CAFE<1% · 1 payment', '1,00 €']]);
  } finally {
    window.matchMedia = original;
  }
});

test('read in this order: top card, ring, chart, merchants', async () => {
  m.spendingReport.mockResolvedValue(report());
  renderPage();
  await loaded();
  expect(screen.getByRole('group', { name: 'Month' }).compareDocumentPosition(card('Where it went'))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(screen.getAllByRole('heading', { level: 2 }).map(text)).toEqual(['Where it went', 'Income vs expenses', 'Top merchants']);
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
    await loaded();
    await pickOption('Account', 'Savings');
    expect(screen.getByTestId('address')).toHaveTextContent('?month=2026-08&accountId=2');
  });

  test('a month button keeps the account, and the old figures until the new ones are here', async () => {
    let arrive = (_: SpendingSummary) => {};
    renderWithProviders(<><Spending /><Address /></>, { route: '/spending?accountId=2' });
    await loaded();
    m.spendingReport.mockReturnValue(new Promise<SpendingSummary>((r) => { arrive = r; }));
    await userEvent.click(screen.getByRole('button', { name: 'October 2026' }));
    expect(screen.getByTestId('address')).toHaveTextContent('?accountId=2&month=2026-10');
    expect(m.spendingReport).toHaveBeenLastCalledWith('2026-10', 2);
    expect(card('Where it went')).toHaveTextContent('November 2026');
    // The top card has October chosen, so November's income can't stand there.
    expect(screen.getByTestId('figure-income')).not.toBeVisible();
    arrive(report({ month: '2026-10' }));
    await waitFor(() => expect(card('Where it went')).toHaveTextContent('October 2026'));
    expect(screen.getByTestId('figure-income')).toBeVisible();
  });

  test('a month that fails after another one leaves no figures, but the months to choose from', async () => {
    renderPage();
    await loaded();
    m.spendingReport.mockRejectedValue(new Error('boom'));
    await userEvent.click(screen.getByRole('button', { name: 'October 2026' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByTestId('figure-income')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Where it went' })).not.toBeInTheDocument();
    m.spendingReport.mockResolvedValue(report());
    await userEvent.click(screen.getByRole('button', { name: 'November 2026' }));
    expect(await screen.findByTestId('figure-income')).toBeVisible();
  });

  test("another account never shows the last one's figures", async () => {
    renderPage();
    await loaded();
    m.spendingReport.mockReturnValue(new Promise(() => {}));
    await pickOption('Account', 'Savings');
    await waitFor(() => expect(screen.queryByTestId('figure-income')).not.toBeInTheDocument());
    expect(screen.queryByTestId('ring')).not.toBeInTheDocument();
  });

  test('nonsense in it is ignored', async () => {
    renderPage('/spending?month=soon&accountId=x');
    await waitFor(() => expect(m.spendingReport).toHaveBeenCalledWith(undefined, undefined));
  });
});
