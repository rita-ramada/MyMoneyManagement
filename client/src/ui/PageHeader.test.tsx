import { screen } from '@testing-library/react';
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
  m.listTransactions.mockResolvedValue([]);
  m.listAccounts.mockResolvedValue([]);
});

test('renders the title, the bell, and actions after the bell', () => {
  renderWithProviders(<PageHeader title="Spending" actions={<button type="button">Export</button>} />);
  expect(screen.getByRole('heading', { level: 1, name: 'Spending' })).toBeInTheDocument();
  const bell = screen.getByRole('button', { name: 'Notifications' });
  const action = screen.getByRole('button', { name: 'Export' });
  expect(bell.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
