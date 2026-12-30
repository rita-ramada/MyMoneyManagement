import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api, AppNotRunningError } from './api';
import App from './App';
import { pickOption, renderWithProviders } from './test-utils';

vi.mock('./api', async (orig) => {
  const real = await orig<typeof import('./api')>();
  return { ...real, api: Object.fromEntries(Object.keys(real.api).map((k) => [k, vi.fn()])) };
});
const m = api as unknown as Record<string, ReturnType<typeof vi.fn>>;
const user = userEvent.setup();

const tx = {
  id: 11, accountId: 1, date: '2026-08-10', description: 'CORNER BAKERY', merchantKey: 'CORNER BAKERY', amountCents: -480,
  categoryId: 1, categorySource: 'manual', origin: 'manual', importBatchId: null, dedupeHash: 'h',
};
const holding = { id: 1, name: 'World fund', type: 'etf', startDate: '2026-01-01', expectedAnnualReturn: 0.05 };
const point = { month: '2026-08', valueCents: 1000, contributedCents: 900, confirmed: false };
const stopped = () => new AppNotRunningError();

beforeEach(() => {
  for (const f of Object.values(m)) { f.mockReset(); f.mockResolvedValue({}); }
  m.listAccounts.mockResolvedValue([{ id: 1, name: 'Main', bankProfileId: 1, openingBalanceCents: 0, openingBalanceDate: '2026-01-01' }]);
  m.listCategories.mockResolvedValue([{ id: 1, name: 'Groceries', kind: 'expense', icon: null }, { id: 2, name: 'Eating Out', kind: 'expense', icon: null }]);
  m.listBankProfiles.mockResolvedValue([{ id: 1, name: 'Demo Bank' }]);
  m.listRules.mockResolvedValue([{ id: 5, matchType: 'contains', merchantKey: 'BAKERY', categoryId: 2, createdAt: '' }]);
  m.listTransactions.mockResolvedValue({ rows: [tx], total: 1 });
  m.getSettings.mockResolvedValue({ transferPatterns: ['MB WAY'], aiEnabled: false, aiConfigured: true });
  m.suggestCategory.mockResolvedValue({ categoryId: null });
  m.createRule.mockResolvedValue({ id: 6, applicable: 0 });
  m.updateRule.mockResolvedValue({ id: 5, applicable: 3 });
  m.applyRule.mockResolvedValue({ updated: 3 });
  m.investmentsReport.mockResolvedValue({ holdings: [{ holding, series: [point], latest: point, gainCents: 100, gainPct: 0.1 }] });
  m.listContributions.mockResolvedValue([{ id: 7, holdingId: 1, kind: 'one_off', amountCents: 900, effectiveFrom: '2026-01-01' }]);
  m.listValuations.mockResolvedValue([{ id: 8, holdingId: 1, date: '2026-08-01', valueCents: 1000 }]);
  m.netWorth.mockResolvedValue([]);
  m.spendingReport.mockResolvedValue({
    month: '2026-08', byCategory: [], totalExpenseCents: 0, totalIncomeCents: 0, investedCents: 0, uncategorizedCount: 0, paidCents: 0, topMerchants: [], last12: [],
  });
});

const open = (route: string) => renderWithProviders(<App />, { route });
const press = async (name: string | RegExp) => user.click(await screen.findByRole('button', { name }));
const confirmIn = async (title: RegExp, button: string) => user.click(within(await screen.findByRole('dialog', { name: title })).getByRole('button', { name: button }));
/** The confirmation, not other text on the page that happens to say the same. */
const toast = async (title: string) => {
  const found = await screen.findByText(title, { selector: '.toast *' });
  return found.closest<HTMLElement>('.toast')!;
};

describe('Transactions', () => {
  beforeEach(async () => { open('/transactions'); await screen.findByText('CORNER BAKERY'); });

  test('adding', async () => {
    await press('Add transaction');
    await user.type(await screen.findByRole('textbox', { name: 'Description' }), 'Gym');
    await user.type(screen.getByRole('textbox', { name: 'Amount (€)' }), '12,30');
    await press('Save transaction');
    expect(await toast('Transaction saved')).toHaveTextContent(/Gym, -12,30/);
  });
  test('changing the category, and deleting', async () => {
    await press('Edit');
    await pickOption('Category for CORNER BAKERY', 'Eating Out');
    expect(await toast('Category saved')).toHaveTextContent('CORNER BAKERY: Eating Out');
    await press('Delete CORNER BAKERY');
    await confirmIn(/^Delete "CORNER/, 'Delete');
    expect(await toast('Transaction deleted')).toHaveTextContent('CORNER BAKERY');
  });
  test('a rule', async () => {
    await press('Edit');
    await press('Create rule from CORNER BAKERY');
    await press('Save rule');
    expect(await toast('Rule saved')).toHaveTextContent('CORNER BAKERY');
  });
  test('a delete that fails says so, and the next change that works clears it', async () => {
    m.deleteTransaction.mockRejectedValueOnce(stopped());
    await press('Edit');
    await press('Delete CORNER BAKERY');
    await confirmIn(/^Delete "CORNER/, 'Delete');
    expect(await screen.findByRole('alert')).toHaveTextContent("CORNER BAKERY not deleted: the app isn't running");
    await pickOption('Category for CORNER BAKERY', 'Eating Out');
    await toast('Category saved');
    expect(screen.queryByRole('alert')).toBeNull();
  });
  test('a failed category change is still reported when another row is saved meanwhile', async () => {
    let failFirst!: (e: Error) => void;
    m.listTransactions.mockResolvedValue({ rows: [tx, { ...tx, id: 12, description: 'GYM' }], total: 2 });
    m.updateTransaction.mockImplementation((id: number) => (id === 11 ? new Promise((_r, no) => { failFirst = no; }) : Promise.resolve({})));
    await press('Add transaction');
    await user.type(await screen.findByRole('textbox', { name: 'Description' }), 'x');
    await user.type(screen.getByRole('textbox', { name: 'Amount (€)' }), '1');
    await press('Save transaction'); // reloads the list, now with two rows
    await screen.findByText('GYM');
    await press('Edit');
    await pickOption('Category for CORNER BAKERY', 'Eating Out');
    await pickOption('Category for GYM', 'Eating Out');
    await toast('Category saved');
    failFirst(stopped());
    expect(await screen.findByRole('alert')).toHaveTextContent('Category of CORNER BAKERY not saved');
  });
  test('a failed category change is forgotten once the row is saved in its form', async () => {
    m.updateTransaction.mockRejectedValueOnce(stopped());
    await press('Edit');
    await pickOption('Category for CORNER BAKERY', 'Eating Out');
    await screen.findByRole('alert');
    await press('Edit CORNER BAKERY');
    await press('Save transaction');
    await toast('Transaction saved');
    expect(screen.queryByRole('alert')).toBeNull();
  });
  test('a save that fails keeps the form and what was typed', async () => {
    m.createTransaction.mockRejectedValue(stopped());
    await press('Add transaction');
    await user.type(await screen.findByRole('textbox', { name: 'Description' }), 'Gym');
    await user.type(screen.getByRole('textbox', { name: 'Amount (€)' }), '12,30');
    await press('Save transaction');
    expect(await screen.findByRole('alert')).toHaveTextContent('then press Save transaction. What you typed stays here.');
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveValue('Gym');
  });
});

describe('Investments', () => {
  beforeEach(async () => { open('/investments'); await screen.findByRole('button', { name: 'Manage' }); });

  test('updating a value', async () => {
    await press('Update value');
    await user.type(await screen.findByRole('textbox', { name: 'Current value (€)' }), '11');
    await press('Save value');
    expect(await toast('Value saved')).toHaveTextContent('World fund');
  });
  test('saving an existing holding closes its dialog', async () => {
    await press('Manage');
    await user.type(await screen.findByRole('textbox', { name: 'Name' }), ' 2');
    await press('Save holding');
    expect(await toast('Holding saved')).toHaveTextContent('World fund 2');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Edit/ })).toBeNull());
  });
  test('saving it unchanged closes it too', async () => {
    await press('Manage');
    await press('Save holding');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Edit/ })).toBeNull());
  });
  test('but asks first when a contribution was typed and not added', async () => {
    await press('Manage');
    await user.type(await screen.findByRole('textbox', { name: 'Contribution amount (€)' }), '50');
    await press('Save holding');
    expect(await screen.findByRole('dialog', { name: 'Discard changes?' })).toBeInTheDocument();
    expect(m.updateHolding).toHaveBeenCalledTimes(1);
  });
  test('contributions, values and the holding itself', async () => {
    await press('Manage');
    await user.type(await screen.findByRole('textbox', { name: 'Contribution amount (€)' }), '50');
    await press('Add');
    await toast('Contribution added');
    await user.click(screen.getAllByRole('button', { name: 'Remove' })[0]);
    await confirmIn(/contribution/, 'Remove');
    await toast('Contribution removed');
    await user.click(screen.getAllByRole('button', { name: 'Remove' }).at(-1)!);
    await confirmIn(/^Remove this value/, 'Remove');
    await toast('Value removed');
    await press('Delete holding');
    await confirmIn(/^Delete "World fund"/, 'Delete');
    await toast('Holding deleted');
  });
  test('contributions and values that fail to load say so', async () => {
    m.listContributions.mockRejectedValue(stopped());
    m.listValuations.mockRejectedValue(stopped());
    await press('Manage');
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));
    m.listContributions.mockResolvedValue([]);
    m.listValuations.mockResolvedValue([]);
    screen.getAllByRole('button', { name: 'Try again' })[0].focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(screen.getByRole('dialog', { name: /^Edit/ })).toContainElement(document.activeElement as HTMLElement);
  });
});

describe('Settings', () => {
  test('accounts', async () => {
    open('/settings');
    await press('+ New account');
    await user.type(await screen.findByRole('textbox', { name: 'Account name' }), 'Joint');
    await press('Add account');
    expect(await toast('Account added')).toHaveTextContent('Joint');
    await press('Edit Main');
    await press('Save account');
    expect(await toast('Account saved')).toHaveTextContent('Main');
  });
  test('categories', async () => {
    open('/settings?section=categories');
    await press('+ New category');
    await user.type(await screen.findByRole('textbox', { name: 'New category' }), 'Pets');
    await press('Add category');
    expect(await toast('Category added')).toHaveTextContent('Pets');
    await press('Actions for Groceries');
    await user.click(await screen.findByRole('menuitem', { name: 'Change to transfer' }));
    expect(await toast('Category saved')).toHaveTextContent('Groceries');
  });
  test('bank formats', async () => {
    open('/settings?section=formats');
    await press('Actions for Demo Bank');
    await user.click(await screen.findByRole('menuitem', { name: 'Rename' }));
    await user.type(await screen.findByRole('textbox', { name: 'New name for Demo Bank' }), ' 2{Enter}');
    expect(await toast('Bank format saved')).toHaveTextContent('Demo Bank 2');
    await press('Actions for Demo Bank');
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    await confirmIn(/^Delete "Demo/, 'Delete');
    await toast('Bank format deleted');
  });
  test('rules, saying how many transactions changed', async () => {
    open('/settings?section=rules');
    await press('Edit rule for BAKERY');
    await press('Save rule');
    await press('Apply');
    expect(await toast('Rule applied')).toHaveTextContent('3 transactions changed');
    await press('Delete rule for BAKERY');
    await confirmIn(/^Delete the rule/, 'Delete');
    expect(await toast('Rule deleted')).toHaveTextContent('BAKERY');
  });
  test('AI and privacy', async () => {
    open('/settings?section=ai');
    await user.click(await screen.findByRole('switch', { name: /Use AI/ }));
    await toast('AI turned on');
    await user.type(screen.getByRole('textbox', { name: 'New word' }), 'rent');
    await press('Add word');
    expect(await toast('Word added')).toHaveTextContent('RENT');
    await press('Remove MB WAY');
    await confirmIn(/^Remove "MB/, 'Remove');
    expect(await toast('Word removed')).toHaveTextContent('MB WAY');
  });
});

describe('with the app stopped', () => {
  beforeEach(() => { for (const f of Object.values(m)) f.mockRejectedValue(stopped()); });

  test('Home says it once, and Try again brings the page back', async () => {
    open('/');
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(1));
    expect(screen.getByRole('alert')).toHaveTextContent("The app isn't running");
    expect(screen.queryByText(/No transactions/)).toBeNull();
    m.netWorth.mockResolvedValue([]);
    m.listAccounts.mockResolvedValue([]);
    m.listTransactions.mockResolvedValue({ rows: [], total: 0 });
    m.spendingReport.mockResolvedValue({
      month: '2026-08', byCategory: [], totalExpenseCents: 0, totalIncomeCents: 0, investedCents: 0, uncategorizedCount: 0, paidCents: 0, topMerchants: [], last12: [],
    });
    await press('Try again');
    expect(await screen.findByText('Recent')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('Try again keeps the keyboard where it is when it fails again', async () => {
    m.netWorth.mockImplementation(() => new Promise((_r, no) => { setTimeout(() => no(stopped()), 60); }));
    open('/net-worth');
    (await screen.findByRole('button', { name: 'Try again' })).focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(m.netWorth).toHaveBeenCalledTimes(2));
    expect(document.body).not.toHaveFocus();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Try again' })).toHaveFocus());
  });

  test.each(['/spending', '/transactions', '/investments', '/net-worth', '/import', '/settings'])('%s offers to try again', async (route) => {
    open(route);
    expect(await screen.findByRole('alert')).toHaveTextContent("The app isn't running");
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByText(/No transactions match|No holdings yet|No categories/)).toBeNull();
  });
});

test('Transactions says so when only the categories fail: names would be missing', async () => {
  m.listCategories.mockRejectedValue(stopped());
  open('/transactions');
  expect(await screen.findByRole('alert')).toBeInTheDocument();
});

test('Home keeps the last net worth when a refresh fails, and says it failed', async () => {
  m.netWorth.mockResolvedValue([{ month: '2026-08', bankCents: 5000, investmentsCents: 0, totalCents: 5000 }]);
  const { queryClient } = open('/');
  await screen.findByText('Recent');
  await screen.findByRole('link', { name: /Net worth.*50,00/s });
  m.netWorth.mockRejectedValue(stopped());
  await act(() => queryClient.invalidateQueries({ queryKey: ['netWorth'] }));
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Net worth.*50,00/s })).toBeInTheDocument();
});
