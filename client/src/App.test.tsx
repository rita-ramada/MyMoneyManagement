import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { api } from './api';
import App from './App';
import { renderWithProviders } from './test-utils';

const charts = vi.hoisted(() => ({ loaded: false }));
vi.mock('recharts', async (orig) => { charts.loaded = true; return orig(); });
vi.mock('./api', async (orig) => {
  const real = await orig<typeof import('./api')>();
  return { ...real, api: Object.fromEntries(Object.keys(real.api).map((k) => [k, vi.fn()])) };
});
const m = api as unknown as Record<string, ReturnType<typeof vi.fn>>;

beforeEach(() => {
  for (const f of Object.values(m)) { f.mockReset(); f.mockResolvedValue([]); }
  m.spendingReport.mockResolvedValue({
    month: '2026-11', byCategory: [], totalExpenseCents: 0, totalIncomeCents: 0, investedCents: 0,
    uncategorizedCount: 0, paidCents: 0, topMerchants: [], last12: [],
  });
  m.listTransactions.mockResolvedValue({ rows: [], total: 0 });
});

test('the chart library loads only when a page with charts is opened', async () => {
  renderWithProviders(<App />, { route: '/' });
  await screen.findByRole('heading', { level: 1, name: 'Overview' });
  await userEvent.click(screen.getByRole('link', { name: 'Transactions' }));
  await screen.findByRole('heading', { level: 1, name: 'Transactions' });
  expect(charts.loaded).toBe(false);
  await userEvent.click(screen.getByRole('link', { name: 'Net worth' }));
  await screen.findByRole('heading', { level: 1, name: 'Net worth' });
  await waitFor(() => expect(charts.loaded).toBe(true));
});
