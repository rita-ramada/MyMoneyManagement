import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { renderWithProviders } from '../test-utils';
import { api } from '../api';
import Settings from './Settings';

vi.mock('../api', async (orig) => {
  const real = await orig<typeof import('../api')>();
  const fns = Object.fromEntries(Object.keys(real.api).map((k) => [k, vi.fn()]));
  return { ...real, api: fns };
});
const m = api as unknown as Record<string, ReturnType<typeof vi.fn>>;

function renderPage() {
  return renderWithProviders(<Settings />);
}

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  // The page header's notifications bell queries these.
  m.listTransactions.mockResolvedValue({ rows: [], total: 0 });
  m.listAccounts.mockResolvedValue([]);
  m.listAccounts.mockResolvedValue([]);
  m.listBankProfiles.mockResolvedValue([]);
  m.listCategories.mockResolvedValue([{ id: 1, name: 'Groceries', kind: 'expense' }]);
  m.listRules.mockResolvedValue([]);
  m.getSettings.mockResolvedValue({ transferPatterns: ['TRF'], aiEnabled: true, aiConfigured: false });
});

describe('Settings', () => {
  test('shows that no API key is configured', async () => {
    renderPage();
    expect(await screen.findByText(/No API key/)).toBeInTheDocument();
  });

  test('adding an account sends the opening balance in cents', async () => {
    m.createAccount.mockResolvedValue({ id: 1, name: 'Main', bankProfileId: null, openingBalanceCents: 123450, openingBalanceDate: '2026-01-01' });
    renderPage();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Account name'), 'Main');
    await user.type(screen.getByLabelText('Opening balance (€)'), '1234,50');
    await user.clear(screen.getByLabelText('Opening balance date'));
    await user.type(screen.getByLabelText('Opening balance date'), '2026-01-01');
    await user.click(screen.getByRole('button', { name: 'Add account' }));
    await waitFor(() => expect(m.createAccount).toHaveBeenCalledWith({
      name: 'Main', bankProfileId: null, openingBalanceCents: 123450, openingBalanceDate: '2026-01-01',
    }));
  });

  test('editing an account sends the corrected opening balance (final review I4)', async () => {
    m.listAccounts.mockResolvedValue([{ id: 7, name: 'Main', bankProfileId: 3, openingBalanceCents: 100000, openingBalanceDate: '2026-01-01' }]);
    m.updateAccount.mockResolvedValue({});
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Edit Main' }));
    const bal = screen.getByLabelText('Edit opening balance (€)');
    await user.clear(bal);
    await user.type(bal, '1200,50');
    await user.click(screen.getByRole('button', { name: 'Save account' }));
    await waitFor(() => expect(m.updateAccount).toHaveBeenCalledWith(7, {
      name: 'Main', bankProfileId: 3, openingBalanceCents: 120050, openingBalanceDate: '2026-01-01',
    }));
  });
});
