import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import { api } from '../api';
import { renderWithProviders } from '../test-utils';
import { PageHeader } from './PageHeader';

vi.mock('../api', async (orig) => {
  const real = await orig<typeof import('../api')>();
  return { ...real, api: Object.fromEntries(Object.keys(real.api).map((k) => [k, vi.fn()])) };
});
const m = api as unknown as Record<string, ReturnType<typeof vi.fn>>;

beforeEach(() => {
  m.listTransactions.mockResolvedValue({ rows: [], total: 0 });
  m.listAccounts.mockResolvedValue([]);
});

const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

test('order on every page: page actions, then the bell, then "+ Import CSV"', () => {
  renderWithProviders(<PageHeader title="Spending" actions={<button type="button">Export</button>} />, { route: '/spending' });
  expect(screen.getByRole('heading', { level: 1, name: 'Spending' })).toBeInTheDocument();
  const action = screen.getByRole('button', { name: 'Export' });
  const bell = screen.getByRole('button', { name: /^Notifications/ });
  const importBtn = screen.getByRole('button', { name: '+ Import CSV' });
  expect(follows(action, bell)).toBe(true);
  expect(follows(bell, importBtn)).toBe(true);
  expect(importBtn).toBeEnabled();
});

test('"+ Import CSV" navigates to the import page', async () => {
  renderWithProviders(
    <Routes>
      <Route path="/spending" element={<PageHeader title="Spending" />} />
      <Route path="/import" element={<p>IMPORT PAGE</p>} />
    </Routes>,
    { route: '/spending' },
  );
  await userEvent.click(screen.getByRole('button', { name: '+ Import CSV' }));
  expect(await screen.findByText('IMPORT PAGE')).toBeInTheDocument();
});

test('on the Import page "+ Import CSV" stays in place but is disabled', () => {
  renderWithProviders(<PageHeader title="Import bank CSV" />, { route: '/import' });
  expect(screen.getByRole('button', { name: '+ Import CSV' })).toBeDisabled();
});
