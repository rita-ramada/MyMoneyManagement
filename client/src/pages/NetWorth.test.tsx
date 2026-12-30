import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api';
import { renderWithProviders } from '../test-utils';
import NetWorth from './NetWorth';

vi.mock('../api', async (orig) => {
  const real = await orig<typeof import('../api')>();
  return { ...real, api: Object.fromEntries(Object.keys(real.api).map((k) => [k, vi.fn()])) };
});
const m = api as unknown as Record<string, ReturnType<typeof vi.fn>>;

const point = (month: string, bankCents: number, investmentsCents: number) =>
  ({ month, bankCents, investmentsCents, totalCents: bankCents + investmentsCents });

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  // The page header's notifications bell queries these.
  m.listTransactions.mockResolvedValue({ rows: [], total: 0 });
  m.listAccounts.mockResolvedValue([]);
});

describe('Net worth', () => {
  test('one month shows bars with the figures instead of a chart, and no change badge', async () => {
    m.netWorth.mockResolvedValue([point('2026-11', 820000, 310000)]);
    renderWithProviders(<NetWorth />);
    const bars = await screen.findByTestId('single-month');
    expect(bars).toHaveTextContent('November 2026');
    expect(bars).toHaveTextContent(/Bank accounts.*8\D?200,00/);
    expect(bars).toHaveTextContent(/Investments.*3\D?100,00/);
    expect(screen.queryByText(/ vs /)).not.toBeInTheDocument();
  });

  test('two months show the change against the previous one and no single-month bars', async () => {
    m.netWorth.mockResolvedValue([point('2026-10', 100000, 0), point('2026-11', 100000, 10000)]);
    renderWithProviders(<NetWorth />);
    expect(await screen.findByText(/▲ 10,0% · \+100,00.* vs October/)).toBeInTheDocument();
    expect(document.querySelector('.recharts-responsive-container')).toBeInTheDocument();
    expect(screen.queryByTestId('single-month')).not.toBeInTheDocument();
  });

  test('the headline card is see-through, the chart is solid', async () => {
    m.netWorth.mockResolvedValue([point('2026-10', 100000, 0), point('2026-11', 100000, 10000)]);
    renderWithProviders(<NetWorth />);
    expect((await screen.findByTestId('split-bar')).closest('.mantine-Card-root')).toHaveClass('glass');
    expect(screen.getAllByText('Over time')[0].closest('.mantine-Card-root')).not.toHaveClass('glass');
  });

  test('without accounts it points to Settings', async () => {
    m.netWorth.mockResolvedValue([]);
    renderWithProviders(<NetWorth />);
    expect(await screen.findByRole('link', { name: 'Open Settings' })).toHaveAttribute('href', '/settings');
  });
});

test('the trend can also be read as a table', async () => {
  m.netWorth.mockResolvedValue([point('2026-10', 100000, 0), point('2026-11', 100000, 10000)]);
  renderWithProviders(<NetWorth />);
  const table = await screen.findByRole('table', { name: 'Over time' });
  expect(within(table).getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['Month', 'Bank accounts', 'Investments', 'Total']);
  expect(within(table).getAllByRole('row')[2]).toHaveTextContent(/November 2026.*1\D?000,00.*100,00.*1\D?100,00/);
});
