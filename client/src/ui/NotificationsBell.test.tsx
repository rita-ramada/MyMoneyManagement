import type { Transaction } from '@mmm/shared/src/types';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api';
import { renderWithProviders } from '../test-utils';
import { NotificationsBell } from './NotificationsBell';

vi.mock('../api', async (orig) => {
  const real = await orig<typeof import('../api')>();
  return { ...real, api: Object.fromEntries(Object.keys(real.api).map((k) => [k, vi.fn()])) };
});
const m = api as unknown as Record<string, ReturnType<typeof vi.fn>>;

const tx = (p: Partial<Transaction>): Transaction => ({
  id: 1, accountId: 1, date: '2026-11-20', description: 'X', merchantKey: 'X', amountCents: -100,
  categoryId: null, categorySource: 'none', origin: 'manual', importBatchId: null, dedupeHash: 'h', ...p,
});
const account = { id: 1, name: 'Santander', bankProfileId: 1, openingBalanceCents: 0, openingBalanceDate: '2026-01-01' };
const page = (rows: Transaction[], total = rows.length) => ({ rows, total });
const isoDaysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function renderBell() {
  return renderWithProviders(
    <Routes>
      <Route path="/" element={<NotificationsBell />} />
      <Route path="/transactions" element={<p>TX PAGE</p>} />
    </Routes>,
  );
}

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  m.listAccounts.mockResolvedValue([account]);
});

describe('NotificationsBell', () => {
  test('shows a count, lists items, and navigates on action', async () => {
    const uncategorized = [tx({ id: 1 }), tx({ id: 2 }), tx({ id: 3 })];
    m.listTransactions.mockImplementation(async (f: { categoryId?: unknown }) =>
      f.categoryId === 'none' ? page(uncategorized) : page([tx({ id: 9, origin: 'import', date: isoDaysAgo(92) })]));
    renderBell();
    const bell = screen.getByRole('button', { name: /^Notifications/ });
    await waitFor(() => expect(bell.parentElement).toHaveTextContent('2'));
    await userEvent.click(bell);
    expect(await screen.findByText('3 uncategorized transactions')).toBeInTheDocument();
    expect(screen.getByText('Last import 92 days ago')).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Review' }));
    expect(await screen.findByText('TX PAGE')).toBeInTheDocument();
  });

  test('the button itself says it opens a popup, and whether it is open', async () => {
    m.listTransactions.mockResolvedValue(page([]));
    renderBell();
    const bell = screen.getByRole('button', { name: /^Notifications/ });
    expect(bell).toHaveAttribute('aria-haspopup', 'dialog');
    expect(bell).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(bell);
    expect(bell).toHaveAttribute('aria-expanded', 'true');
  });

  test('nothing to report → no badge and "All caught up"', async () => {
    m.listTransactions.mockImplementation(async (f: { categoryId?: unknown }) =>
      f.categoryId === 'none' ? page([]) : page([tx({ origin: 'import', date: isoDaysAgo(2) })]));
    renderBell();
    await waitFor(() => expect(m.listTransactions).toHaveBeenCalledTimes(2));
    const bell = screen.getByRole('button', { name: /^Notifications/ });
    expect(bell.parentElement?.textContent).toBe('');
    await userEvent.click(bell);
    expect(await screen.findByText('All caught up')).toBeInTheDocument();
  });

  test('asks for one row each and uses total for the count', async () => {
    m.listTransactions.mockImplementation(async (f: { categoryId?: unknown }) =>
      f.categoryId === 'none' ? page([tx({ id: 1 })], 42) : page([tx({ id: 9, origin: 'import', date: isoDaysAgo(2) })], 500));
    renderBell();
    await userEvent.click(screen.getByRole('button', { name: /^Notifications/ }));
    expect(await screen.findByText('42 uncategorized transactions')).toBeInTheDocument();
    expect(m.listTransactions).toHaveBeenCalledWith({ categoryId: 'none' }, { pageSize: 1 });
    expect(m.listTransactions).toHaveBeenCalledWith({ origin: 'import' }, { pageSize: 1 });
  });

  test('a failing query still renders the bell without a badge', async () => {
    m.listTransactions.mockRejectedValue(new Error('server down'));
    renderBell();
    await waitFor(() => expect(m.listTransactions).toHaveBeenCalled());
    const bell = screen.getByRole('button', { name: /^Notifications/ });
    expect(bell.parentElement?.textContent).toBe('');
    await userEvent.click(bell);
    expect(await screen.findByText("Couldn't check")).toBeInTheDocument();
    expect(screen.queryByText('All caught up')).toBeNull();
  });
});

test('its name says how many items are waiting', async () => {
  m.listTransactions.mockResolvedValue(page([]));
  renderBell();
  expect(await screen.findByRole('button', { name: 'Notifications, 1 waiting' })).toBeInTheDocument();
});
