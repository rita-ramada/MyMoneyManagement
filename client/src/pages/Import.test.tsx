import type { Account, BankProfile, ImportPreview, PreviewRow } from '@mmm/shared/src/types';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, Route, Routes, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api';
import { renderWithProviders } from '../test-utils';
import { reloadOnMissingPage } from '../ui/reloadOnMissingPage';
import Import from './Import';
import { ImportDraftProvider } from './import/ImportDraft';

vi.mock('../api', async (orig) => {
  const real = await orig<typeof import('../api')>();
  return { ...real, api: Object.fromEntries(Object.keys(real.api).map((k) => [k, vi.fn()])) };
});
vi.mock('../ui/reloadOnMissingPage', () => ({ reloadOnMissingPage: vi.fn() }));
const m = api as unknown as Record<string, ReturnType<typeof vi.fn>>;

const profile: BankProfile = {
  id: 3, name: 'My bank', delimiter: ';', skipRows: 0, hasHeader: true, dateCol: 0, descriptionCols: [1],
  amountMode: 'single', amountCol: 2, debitCol: null, creditCol: null, dateFormat: 'DD/MM/YYYY', decimalSeparator: ',', invertSign: false,
};
const { id: _id, ...profileInput } = profile;
const main: Account = { id: 1, name: 'Main', bankProfileId: 3, openingBalanceCents: 0, openingBalanceDate: '2026-01-01' };
const fresh: Account = { ...main, id: 2, name: 'New account', bankProfileId: null };
const row = (description: string): PreviewRow => ({
  key: description, line: 2, date: '2026-11-05', description, amountCents: -100, status: 'new',
  categoryId: null, categorySource: 'none', matchedManual: null,
});
const previewOf = (...names: string[]): ImportPreview => ({ rows: names.map(row), errors: [], aiNotice: null });
const csv = (name = 'nov.csv') => new File(['Date;Text;Amount\n05/11/2026;SHOP;-1,00'], name, { type: 'text/csv' });

const user = userEvent.setup({ applyAccept: false });
const dropCsv = async (f = csv()) => user.upload(await screen.findByLabelText('CSV file'), f);
const toFileStep = async () => {
  const next = await screen.findByRole('button', { name: 'Continue' });
  await waitFor(() => expect(next).toBeEnabled());
  await user.click(next);
};

function Browser() {
  const navigate = useNavigate();
  return (
    <>
      <button type="button" onClick={() => navigate(-1)}>BACK</button>
      <Link to="/elsewhere">ELSEWHERE</Link>
      <Link to="/import">MENU IMPORT</Link>
    </>
  );
}
/** The page with the draft above the routes, as in App. */
const renderImport = (route = '/import') => renderWithProviders(
  <ImportDraftProvider>
    <Browser />
    <Routes>
      <Route path="/import" element={<Import />} />
      <Route path="/elsewhere" element={<p>ANOTHER PAGE</p>} />
    </Routes>
  </ImportDraftProvider>,
  { route },
);
const goElsewhere = async () => {
  await user.click(screen.getByRole('link', { name: 'ELSEWHERE' }));
  expect(await screen.findByText('ANOTHER PAGE')).toBeInTheDocument();
};
const menuImport = () => user.click(screen.getByRole('link', { name: 'MENU IMPORT' }));
const back = () => user.click(screen.getByRole('button', { name: 'BACK' }));
/** Whether the browser would ask "Leave site?". */
const asksBeforeClosing = () => {
  const e = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(e);
  return e.defaultPrevented;
};

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  // The page header's notifications bell queries these.
  m.listTransactions.mockResolvedValue({ rows: [], total: 0 });
  m.listAccounts.mockResolvedValue([main]);
  m.listBankProfiles.mockResolvedValue([profile]);
  m.listCategories.mockResolvedValue([{ id: 1, name: 'Groceries', kind: 'expense', icon: null }]);
  m.importPreview.mockResolvedValue(previewOf('SHOP'));
  m.importColumns.mockResolvedValue({ cells: [['Date', 'Text', 'Amount'], ['05/11/2026', 'SHOP', '-1,00']] });
  m.importCommit.mockResolvedValue({ batchId: 1, saved: 1, skipped: 0 });
});

describe('Import', () => {
  test('without accounts the page says what to do first', async () => {
    m.listAccounts.mockResolvedValue([]);
    renderImport();
    expect(await screen.findByRole('link', { name: 'Add an account' })).toHaveAttribute('href', '/settings');
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
  });

  test('a known bank goes from file straight to the preview, then saves', async () => {
    renderImport();
    await toFileStep();
    await dropCsv();
    await user.click(await screen.findByRole('button', { name: 'Save 1 transaction' }));
    expect(m.importPreview).toHaveBeenCalledWith(expect.objectContaining({ accountId: 1, profile: profileInput }));
    expect(await screen.findByText(/Saved 1 transaction/)).toBeInTheDocument();
    expect(m.importCommit).toHaveBeenCalledWith(expect.objectContaining({ accountId: 1, fileName: 'nov.csv' }));

    await user.click(screen.getByRole('button', { name: 'Import another file' }));
    expect(await screen.findByLabelText('CSV file')).toBeInTheDocument();
  });

  test('an account without a bank format asks to map the columns, then previews with the saved format', async () => {
    m.listAccounts.mockResolvedValue([fresh]);
    m.listBankProfiles.mockResolvedValue([]);
    m.createBankProfile.mockResolvedValue(profile);
    m.updateAccount.mockResolvedValue({});
    renderImport();
    await toFileStep();
    await dropCsv();
    await user.type(await screen.findByLabelText('Bank name'), 'My bank');
    await screen.findAllByRole('option', { name: /Column 3/ });
    await user.selectOptions(screen.getByLabelText('Date column'), '0');
    await user.selectOptions(screen.getByLabelText('Description column'), '1');
    await user.selectOptions(screen.getByLabelText('Amount column'), '2');
    await user.click(screen.getByRole('button', { name: 'Save bank format' }));
    expect(await screen.findByRole('button', { name: 'Save 1 transaction' })).toBeInTheDocument();
    expect(m.updateAccount).toHaveBeenCalledWith(2, expect.objectContaining({ bankProfileId: 3 }));
    const full = m.importPreview.mock.calls.map((c) => c[0]).filter((b) => b.categorize !== false);
    expect(full).toEqual([expect.objectContaining({ accountId: 2, profile: profileInput })]);
  });

  test('a file that is not a CSV is refused with a reason', async () => {
    renderImport();
    await toFileStep();
    await dropCsv(new File(['x'], 'photo.png', { type: 'image/png' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("isn't a CSV file");
    expect(m.importPreview).not.toHaveBeenCalled();
  });

  test('a file that cannot be read says so', async () => {
    renderImport();
    await toFileStep();
    const f = csv();
    f.arrayBuffer = () => Promise.reject(new Error('gone'));
    await dropCsv(f);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be read');
  });

  test('going back to an earlier step and returning keeps the categories already picked', async () => {
    renderImport();
    await toFileStep();
    await dropCsv();
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Category for SHOP' }), '1');
    await user.click(screen.getByRole('button', { name: /File/ }));
    expect(screen.getByLabelText('CSV file')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Preview/ }));
    expect(screen.getByRole('combobox', { name: 'Category for SHOP' })).toHaveValue('1');
    expect(m.importPreview).toHaveBeenCalledTimes(1);
  });

  test('a slow preview of a replaced file never overwrites the new one', async () => {
    let finishOld!: (p: ImportPreview) => void;
    m.importPreview.mockReturnValueOnce(new Promise((r) => { finishOld = r; }));
    m.importPreview.mockResolvedValueOnce(previewOf('NEW FILE'));
    renderImport();
    await toFileStep();
    await dropCsv(csv('old.csv'));
    await screen.findByText(/Reading the file/);
    await user.click(screen.getByRole('button', { name: /File/ }));
    await dropCsv(csv('new.csv'));
    expect(await screen.findByText('NEW FILE')).toBeInTheDocument();
    finishOld(previewOf('OLD FILE'));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText('OLD FILE')).not.toBeInTheDocument();
    expect(screen.getByText('NEW FILE')).toBeInTheDocument();
  });

  test('a bank format saved late for one account never previews or saves into another', async () => {
    m.listAccounts.mockResolvedValue([fresh, main]);
    m.listBankProfiles.mockResolvedValue([{ ...profile }]);
    let finishSave!: (p: BankProfile) => void;
    m.createBankProfile.mockReturnValue(new Promise((r) => { finishSave = r; }));
    m.updateAccount.mockResolvedValue({});
    renderImport();
    const pick = async (name: string) => {
      await user.click(await screen.findByLabelText('Account', { selector: 'input' }));
      await user.click(await screen.findByRole('option', { name }));
    };
    await pick('New account');
    await toFileStep();
    await dropCsv();
    await user.type(await screen.findByLabelText('Bank name'), 'X');
    await screen.findAllByRole('option', { name: /Column 3/ });
    await user.selectOptions(screen.getByLabelText('Date column'), '0');
    await user.selectOptions(screen.getByLabelText('Description column'), '1');
    await user.selectOptions(screen.getByLabelText('Amount column'), '2');
    await user.click(screen.getByRole('button', { name: 'Save bank format' }));
    await user.click(screen.getByRole('button', { name: /Account/ }));
    await pick('Main');
    finishSave(profile);
    await waitFor(() => expect(m.updateAccount).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument();
    expect(m.importPreview.mock.calls.filter(([b]) => b.categorize !== false)).toEqual([]);
  });

  test('the drop area is a named button and a new step takes focus', async () => {
    renderImport();
    await toFileStep();
    expect(screen.getByRole('button', { name: 'Choose a CSV file' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('group', { name: 'File' })).toHaveFocus();
  });

  test('switching to another account drops the preview made for the first one', async () => {
    m.listAccounts.mockResolvedValue([main, fresh]);
    renderImport();
    const pick = async (name: string) => {
      await user.click(await screen.findByLabelText('Account', { selector: 'input' }));
      await user.click(await screen.findByRole('option', { name }));
    };
    await pick('Main');
    await toFileStep();
    await dropCsv();
    await screen.findByRole('button', { name: 'Save 1 transaction' });
    await user.click(screen.getByRole('button', { name: /Account/ }));
    await pick('New account');
    await toFileStep();
    // The file is kept, and the new account has no format yet.
    expect(await screen.findByLabelText('Bank name')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Save 1/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Reading the file/)).not.toBeInTheDocument();
  });
});

describe('an unfinished import', () => {
  const toPreview = async () => {
    await toFileStep();
    await dropCsv();
    return screen.findByRole('combobox', { name: 'Category for SHOP' });
  };

  test.each([['the menu', menuImport], ['Back', back]])('is kept when leaving the page and returning with %s', async (_how, comeBack) => {
    renderImport();
    await user.selectOptions(await toPreview(), '1');
    await goElsewhere();
    await comeBack();
    expect(await screen.findByRole('combobox', { name: 'Category for SHOP' })).toHaveValue('1');
    expect(m.importPreview).toHaveBeenCalledTimes(1);
  });

  test('keeps a half-done column mapping', async () => {
    m.listAccounts.mockResolvedValue([fresh]);
    renderImport();
    await toFileStep();
    await dropCsv();
    await user.type(await screen.findByLabelText('Bank name'), 'Half');
    await goElsewhere();
    await menuImport();
    expect(await screen.findByLabelText('Bank name')).toHaveValue('Half');
  });

  test('Back walks through the steps', async () => {
    renderImport();
    await toPreview();
    await back();
    expect(await screen.findByRole('group', { name: 'File' })).toBeInTheDocument();
    await back();
    expect(await screen.findByRole('group', { name: 'Account' })).toBeInTheDocument();
  });

  test('an address for a step with nothing in it opens the first step', async () => {
    renderImport('/import?step=preview');
    expect(await screen.findByRole('button', { name: 'Continue' })).toBeInTheDocument();
  });

  test('a save that finishes elsewhere stays there; Import then shows the result once', async () => {
    let finish!: (r: unknown) => void;
    m.importCommit.mockReturnValue(new Promise((r) => { finish = r; }));
    renderImport();
    await toPreview();
    await user.click(screen.getByRole('button', { name: 'Save 1 transaction' }));
    await goElsewhere();
    finish({ batchId: 1, saved: 1, skipped: 0 });
    await waitFor(() => expect(asksBeforeClosing()).toBe(false));
    expect(screen.getByText('ANOTHER PAGE')).toBeInTheDocument();
    await menuImport();
    expect(await screen.findByText(/Saved 1 transaction/)).toBeInTheDocument();
    await goElsewhere();
    await menuImport();
    expect(await screen.findByRole('button', { name: 'Continue' })).toBeInTheDocument();
  });

  test('the browser asks before closing only while a file is waiting to be saved', async () => {
    renderImport();
    await toFileStep();
    expect(asksBeforeClosing()).toBe(false);
    await dropCsv();
    const save = await screen.findByRole('button', { name: 'Save 1 transaction' });
    expect(asksBeforeClosing()).toBe(true);
    await user.click(save);
    await screen.findByText(/Saved 1 transaction/);
    expect(asksBeforeClosing()).toBe(false);
  });

  test('Back after saving never offers the saved rows again', async () => {
    renderImport();
    await toPreview();
    await user.click(screen.getByRole('button', { name: 'Save 1 transaction' }));
    await screen.findByText(/Saved 1 transaction/);
    await back();
    expect(await screen.findByLabelText('CSV file')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Save 1/ })).not.toBeInTheDocument();
  });

  test('transactions that changed since the preview are shown again before anything is saved', async () => {
    m.importPreview.mockResolvedValue(previewOf('SHOP', 'CAFE'));
    renderImport();
    await user.selectOptions(await toPreview(), '1');
    const mine = { ...row('CAFE'), id: 9, accountId: 1, merchantKey: 'CAFE', origin: 'manual', importBatchId: null, dedupeHash: 'x' };
    m.importPreview.mockResolvedValue({ ...previewOf('SHOP', 'CAFE'), rows: [row('SHOP'), { ...row('CAFE'), status: 'possible_manual_match', matchedManual: mine }] });
    await user.click(screen.getByRole('button', { name: 'Save 2 transactions' }));
    expect(await screen.findByText(/changed since this preview/)).toBeInTheDocument();
    expect(m.importCommit).not.toHaveBeenCalled();
    expect(m.importPreview).toHaveBeenLastCalledWith(expect.objectContaining({ categorize: false })); // no second AI request
    expect(screen.getByRole('combobox', { name: 'Category for SHOP' })).toHaveValue('1');
    expect(screen.getByRole('combobox', { name: 'Action for CAFE' })).toHaveValue('skip');
    await user.click(screen.getByRole('button', { name: 'Save 1 transaction' }));
    await screen.findByText(/Saved 1 transaction/);
    expect(m.importCommit.mock.calls[0][0].rows).toEqual([
      expect.objectContaining({ key: 'SHOP', categoryId: 1, action: 'save' }), expect.objectContaining({ key: 'CAFE', action: 'skip' }),
    ]);
  });

  test('keeps its account when a second one is added meanwhile', async () => {
    const { queryClient } = renderImport();
    await toPreview();
    await goElsewhere();
    queryClient.setQueryData(['accounts'], [main, fresh]);
    m.listAccounts.mockResolvedValue([main, fresh]);
    await menuImport();
    await user.click(await screen.findByRole('button', { name: /Account/ }));
    expect(screen.getByLabelText('Account', { selector: 'input' })).toHaveValue('Main');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByRole('combobox', { name: 'Category for SHOP' })).toBeInTheDocument();
  });

  test('turns off the automatic reload after a new build until it is saved', async () => {
    let on = 0;
    vi.mocked(reloadOnMissingPage).mockImplementation(() => { on += 1; return () => { on -= 1; }; });
    renderImport();
    expect(on).toBe(1);
    await toPreview();
    expect(on).toBe(0);
    await user.click(screen.getByRole('button', { name: 'Save 1 transaction' }));
    await screen.findByText(/Saved 1 transaction/);
    expect(on).toBe(1);
  });
});
