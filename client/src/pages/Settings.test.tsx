import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { pickOption, renderWithProviders } from '../test-utils';
import { api } from '../api';
import Settings from './Settings';

vi.mock('../api', async (orig) => {
  const real = await orig<typeof import('../api')>();
  const fns = Object.fromEntries(Object.keys(real.api).map((k) => [k, vi.fn()]));
  return { ...real, api: fns };
});
const m = api as unknown as Record<string, ReturnType<typeof vi.fn>>;

function renderPage(section?: string) {
  return renderWithProviders(<Settings />, { route: section ? `/settings?section=${section}` : '/settings' });
}

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  // The page header's notifications bell queries these.
  m.listTransactions.mockResolvedValue({ rows: [], total: 0 });
  m.listAccounts.mockResolvedValue([]);
  m.listAccounts.mockResolvedValue([]);
  m.listBankProfiles.mockResolvedValue([]);
  m.listCategories.mockResolvedValue([{ id: 1, name: 'Groceries', kind: 'expense', icon: null }]);
  m.listRules.mockResolvedValue([]);
  m.getSettings.mockResolvedValue({ transferPatterns: ['TRF'], aiEnabled: true, aiConfigured: false });
});

describe('Settings', () => {
  test('shows that no API key is configured', async () => {
    renderPage('ai');
    expect(await screen.findByText(/No API key/)).toBeInTheDocument();
  });

  test('adding an account sends the opening balance in cents', async () => {
    m.createAccount.mockResolvedValue({ id: 1, name: 'Main', bankProfileId: null, openingBalanceCents: 123450, openingBalanceDate: '2026-01-01' });
    renderPage();
    const user = userEvent.setup();
    await user.type(await screen.findByRole('textbox', { name: 'Account name' }), 'Main');
    await user.type(screen.getByRole('textbox', { name: 'Opening balance (€)' }), '1234,50');
    await user.clear(screen.getByRole('textbox', { name: 'Opening balance date' }));
    await user.type(screen.getByRole('textbox', { name: 'Opening balance date' }), '2026-01-01');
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
    const bal = screen.getByRole('textbox', { name: 'Opening balance (€)' });
    await user.clear(bal);
    await user.type(bal, '1200,50');
    await user.click(screen.getByRole('button', { name: 'Save account' }));
    await waitFor(() => expect(m.updateAccount).toHaveBeenCalledWith(7, {
      name: 'Main', bankProfileId: 3, openingBalanceCents: 120050, openingBalanceDate: '2026-01-01',
    }));
  });

  test('shows one section at a time and marks it in the list', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Accounts' })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Settings sections' });
    await userEvent.setup().click(within(nav).getByRole('link', { name: 'Backup' }));
    expect(screen.getByRole('button', { name: 'Back up database' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Accounts' })).not.toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Backup' })).toHaveAttribute('aria-current', 'page');
  });

  test('a category is renamed in place from its menu', async () => {
    m.updateCategory.mockResolvedValue({});
    renderPage('categories');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Actions for Groceries' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Rename' }));
    const input = screen.getByLabelText('New name for Groceries');
    await user.clear(input);
    await user.type(input, 'Food{Enter}');
    await waitFor(() => expect(m.updateCategory).toHaveBeenCalledWith(1, { name: 'Food', kind: 'expense' }));
    await waitFor(() => expect(screen.queryByLabelText('New name for Groceries')).not.toBeInTheDocument());
  });

  test('a refused rename stays open and shows why; Escape cancels', async () => {
    m.updateCategory.mockRejectedValue(new Error('A category with that name already exists'));
    renderPage('categories');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Actions for Groceries' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Rename' }));
    await user.type(screen.getByLabelText('New name for Groceries'), ' 2{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('already exists');
    await user.type(screen.getByLabelText('New name for Groceries'), '{Escape}');
    expect(screen.queryByLabelText('New name for Groceries')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('a category kind is changed from its menu', async () => {
    m.updateCategory.mockResolvedValue({});
    renderPage('categories');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Actions for Groceries' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Change to transfer' }));
    await waitFor(() => expect(m.updateCategory).toHaveBeenCalledWith(1, { name: 'Groceries', kind: 'transfer' }));
  });

  test('a category icon is changed from its menu', async () => {
    m.listCategories.mockResolvedValue([{ id: 2, name: 'Pets', kind: 'expense', icon: 'gift' }]);
    m.updateCategory.mockResolvedValue({});
    renderPage('categories');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Actions for Pets' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Change icon' }));
    const dialog = await screen.findByRole('dialog', { name: 'Icon for Pets' });
    expect(within(dialog).getByRole('button', { name: 'Gift', pressed: true })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Paw' }));
    await waitFor(() => expect(m.updateCategory).toHaveBeenCalledWith(2, { name: 'Pets', kind: 'expense', icon: 'paw' }));
    expect(await screen.findByText('Category saved')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Icon for Pets' })).not.toBeInTheDocument());
  });

  test('a refused icon keeps the choices open and shows why', async () => {
    m.updateCategory.mockRejectedValue(new Error('Not found'));
    renderPage('categories');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Actions for Groceries' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Change icon' }));
    const dialog = await screen.findByRole('dialog', { name: 'Icon for Groceries' });
    await user.click(within(dialog).getByRole('button', { name: 'Paw' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Not found');
  });

  test.each([['with the icon picked', 'Paw', { icon: 'paw' }], ['without an icon', null, {}]])('a category is added %s', async (_how, label, icon) => {
    m.createCategory.mockResolvedValue({});
    renderPage('categories');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: '+ New category' }));
    await user.type(screen.getByRole('textbox', { name: 'New category' }), 'Pets');
    if (label) {
      await user.click(screen.getByRole('button', { name: 'Choose icon' }));
      await user.click(await screen.findByRole('button', { name: label }));
    }
    await user.click(screen.getByRole('button', { name: 'Add category' }));
    await waitFor(() => expect(m.createCategory).toHaveBeenCalled());
    expect(m.createCategory.mock.calls[0][0]).toStrictEqual({ name: 'Pets', kind: 'expense', ...icon });
  });

  test('changing one kind keeps a rename in progress on another category', async () => {
    m.listCategories.mockResolvedValue([{ id: 1, name: 'Groceries', kind: 'expense', icon: null }, { id: 2, name: 'Travel', kind: 'expense', icon: null }]);
    m.updateCategory.mockResolvedValue({});
    renderPage('categories');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Actions for Groceries' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Rename' }));
    await user.type(screen.getByLabelText('New name for Groceries'), ' 2');
    await user.click(screen.getByRole('button', { name: 'Actions for Travel' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Change to transfer' }));
    await waitFor(() => expect(m.listCategories).toHaveBeenCalledTimes(2));
    expect(screen.getByLabelText('New name for Groceries')).toHaveValue('Groceries 2');
  });

  test('a bank format is deleted from its menu after confirming', async () => {
    m.listBankProfiles.mockResolvedValue([{ id: 4, name: 'My bank' }]);
    m.deleteBankProfile.mockResolvedValue(undefined);
    renderPage('formats');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Actions for My bank' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const ask = await screen.findByRole('dialog', { name: 'Delete "My bank"?' });
    expect(m.deleteBankProfile).not.toHaveBeenCalled();
    await user.click(within(ask).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(m.deleteBankProfile).toHaveBeenCalledWith(4));
  });

  test('rules are searched by merchant (ignoring accents) or category, and deleted one by one', async () => {
    m.listCategories.mockResolvedValue([{ id: 1, name: 'Groceries', kind: 'expense', icon: null }, { id: 2, name: 'Eating Out', kind: 'expense', icon: null }]);
    m.listRules.mockResolvedValue([
      { id: 10, matchType: 'exact', merchantKey: 'CONTINENTE LISBOA', categoryId: 1, createdAt: '' },
      { id: 11, matchType: 'exact', merchantKey: 'CAFE CENTRAL', categoryId: 2, createdAt: '' },
    ]);
    m.deleteRule.mockResolvedValue(undefined);
    renderPage('rules');
    const user = userEvent.setup();
    const search = await screen.findByLabelText('Search rules');
    await user.type(search, 'café');
    expect(screen.getByText('CAFE CENTRAL')).toBeInTheDocument();
    expect(screen.queryByText('CONTINENTE LISBOA')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('1 of 2');

    await user.clear(search);
    await user.type(search, 'grocer');
    await user.click(screen.getByRole('button', { name: 'Delete rule for CONTINENTE LISBOA' }));
    const ask = await screen.findByRole('dialog', { name: 'Delete the rule for "CONTINENTE LISBOA"?' });
    expect(m.deleteRule).not.toHaveBeenCalled();
    await user.click(within(ask).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(m.deleteRule).toHaveBeenCalledWith(10));

    await user.clear(search);
    await user.type(search, 'zzz');
    expect(screen.getByText('No rules match "zzz".')).toBeInTheDocument();
  });

  test('a rule is added, then applied to the transactions already there', async () => {
    m.createRule.mockResolvedValue({ id: 5, matchType: 'contains', merchantKey: 'MB WAY', categoryId: 1, createdAt: '', applicable: 12 });
    m.applyRule.mockResolvedValue({ updated: 12 });
    renderPage('rules');
    const user = userEvent.setup();
    const add = await screen.findByRole('button', { name: '+ Add rule' });
    await waitFor(() => expect(add).toBeEnabled());
    await user.click(add);
    expect(screen.getByRole('button', { name: 'Save rule' })).toBeDisabled();
    await user.type(screen.getByRole('textbox', { name: 'Text' }), 'mb way');
    await pickOption('Category', 'Groceries');
    await user.click(screen.getByRole('button', { name: 'Save rule' }));
    expect(m.createRule).toHaveBeenCalledWith({ matchType: 'contains', text: 'mb way', categoryId: 1 });
    expect(await screen.findByText('Apply to 12 existing transactions?')).toBeInTheDocument();
    expect(m.applyRule).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(m.applyRule).toHaveBeenCalledWith(5));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('a changed rule asks before closing; a saved one does not', async () => {
    m.createRule.mockResolvedValue({ id: 5, matchType: 'contains', merchantKey: 'MB WAY', categoryId: 1, createdAt: '', applicable: 12 });
    renderPage('rules');
    const user = userEvent.setup();
    const add = await screen.findByRole('button', { name: '+ Add rule' });
    await waitFor(() => expect(add).toBeEnabled());
    await user.click(add);
    await user.type(screen.getByRole('textbox', { name: 'Text' }), 'mb way');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(await screen.findByRole('button', { name: 'Keep editing' }));
    await pickOption('Category', 'Groceries');
    await user.click(screen.getByRole('button', { name: 'Save rule' }));
    await screen.findByText('Apply to 12 existing transactions?');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('a rule is edited; nothing to apply closes the dialog; a refused save says why', async () => {
    const rule = { id: 5, matchType: 'contains', merchantKey: 'MB WAY', categoryId: 1, createdAt: '' };
    m.listRules.mockResolvedValue([rule]);
    m.updateRule.mockRejectedValueOnce(new Error('A rule with that text already exists'));
    m.updateRule.mockResolvedValueOnce({ ...rule, matchType: 'starts_with', applicable: 0 });
    renderPage('rules');
    const user = userEvent.setup();
    const edit = await screen.findByRole('button', { name: 'Edit rule for MB WAY' });
    await waitFor(() => expect(edit).toBeEnabled());
    await user.click(edit);
    await pickOption('Description', 'starts with');
    await user.click(screen.getByRole('button', { name: 'Save rule' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already exists');
    await user.click(screen.getByRole('button', { name: 'Save rule' }));
    expect(m.updateRule).toHaveBeenLastCalledWith(5, { matchType: 'starts_with', text: 'MB WAY', categoryId: 1 });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('words kept from the AI can be added and removed', async () => {
    m.updateSettings.mockResolvedValue({});
    renderPage('ai');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('New word'), 'mb way');
    await user.click(screen.getByRole('button', { name: 'Add word' }));
    await waitFor(() => expect(m.updateSettings).toHaveBeenCalledWith({ transferPatterns: ['TRF', 'MB WAY'] }));
    await user.click(screen.getByRole('button', { name: 'Remove TRF' }));
    const ask = await screen.findByRole('dialog', { name: 'Remove "TRF"?' });
    expect(m.updateSettings).toHaveBeenCalledTimes(1);
    await user.click(within(ask).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(m.updateSettings).toHaveBeenLastCalledWith({ transferPatterns: [] }));
  });
});
