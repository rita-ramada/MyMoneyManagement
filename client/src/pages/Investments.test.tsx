import type { Holding } from '@mmm/shared/src/types';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { pickOption, renderWithProviders } from '../test-utils';
import { api, type HoldingReportRow } from '../api';
import Investments from './Investments';

vi.mock('../api', async (orig) => {
  const real = await orig<typeof import('../api')>();
  return { ...real, api: Object.fromEntries(Object.keys(real.api).map((k) => [k, vi.fn()])) };
});
const m = api as unknown as Record<string, ReturnType<typeof vi.fn>>;

const etf: Holding = { id: 1, name: 'Trading 212 ETFs', type: 'etf', startDate: '2026-01-01', expectedAnnualReturn: 0.07 };
const row: HoldingReportRow = {
  holding: etf,
  series: [
    { month: '2026-10', contributedCents: 100000, valueCents: 103000, confirmed: true },
    { month: '2026-11', contributedCents: 110000, valueCents: 113600, confirmed: false },
  ],
  latest: { month: '2026-11', contributedCents: 110000, valueCents: 113600, confirmed: false },
  gainCents: 3600,
  gainPct: 0.0327,
};

function renderPage() {
  return renderWithProviders(<Investments />);
}

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  // The page header's notifications bell queries these.
  m.listTransactions.mockResolvedValue({ rows: [], total: 0 });
  m.listAccounts.mockResolvedValue([]);
  m.investmentsReport.mockResolvedValue({ holdings: [row] });
  m.listContributions.mockResolvedValue([]);
  m.listValuations.mockResolvedValue([]);
  m.addValuation.mockResolvedValue({ id: 1, holdingId: 1, date: '2026-11-20', valueCents: 150050 });
  m.createHolding.mockImplementation(async (h) => ({ id: 2, ...h }));
});

describe('Investments', () => {
  test('a holding whose latest value is not confirmed is labelled estimated', async () => {
    renderPage();
    const card = await screen.findByRole('article');
    expect(within(card).getByText(/estimated/i)).toBeInTheDocument();
    expect(within(card).getByText(/3,27\s?%/)).toBeInTheDocument();
  });

  test('the holding cards are see-through, the charts are solid', async () => {
    renderPage();
    expect(await screen.findByRole('article')).toHaveClass('glass');
    expect(screen.getByText('Split by type').closest('.mantine-Card-root')).not.toHaveClass('glass');
  });

  test('updating the value posts a valuation in cents', async () => {
    renderPage();
    const user = userEvent.setup();
    const card = await screen.findByRole('article');
    await user.click(within(card).getByRole('button', { name: 'Update value' }));
    const dialog = screen.getByRole('dialog', { name: /Update value/ });
    await user.clear(within(dialog).getByRole('textbox', { name: 'Date' }));
    await user.type(within(dialog).getByRole('textbox', { name: 'Date' }), '2026-11-20');
    await user.type(within(dialog).getByRole('textbox', { name: 'Current value (€)' }), '1500,50');
    await user.click(within(dialog).getByRole('button', { name: 'Save value' }));
    await waitFor(() => expect(m.addValuation).toHaveBeenCalledWith(1, { date: '2026-11-20', valueCents: 150050 }));
  });

  test('an expected return of 2,5 % is saved as 0.025', async () => {
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Add holding' }));
    const dialog = screen.getByRole('dialog', { name: /Add holding/ });
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Certificados de Aforro A');
    await pickOption('Type', 'Savings certificate');
    await user.clear(within(dialog).getByRole('textbox', { name: 'Start date' }));
    await user.type(within(dialog).getByRole('textbox', { name: 'Start date' }), '2025-03-01');
    await user.type(within(dialog).getByRole('textbox', { name: 'Expected yearly return (%)' }), '2,5');
    await user.click(within(dialog).getByRole('button', { name: 'Save holding' }));
    await waitFor(() => expect(m.createHolding).toHaveBeenCalledWith({
      name: 'Certificados de Aforro A', type: 'savings_certificate', startDate: '2025-03-01', expectedAnnualReturn: 0.025,
    }));
  });

  test('a wrong valuation can be seen and deleted in the manage dialog (final review I5)', async () => {
    m.listValuations.mockResolvedValue([{ id: 9, holdingId: 1, date: '2026-11-15', valueCents: 1200000 }]);
    m.deleteValuation.mockResolvedValue(undefined);
    renderPage();
    const user = userEvent.setup();
    await user.click(within(await screen.findByRole('article')).getByRole('button', { name: 'Manage' }));
    const dialog = screen.getByRole('dialog');
    const item = (await within(dialog).findByText(/2026-11-15/)).closest('li')!;
    await user.click(within(item).getByRole('button', { name: 'Remove' }));
    const ask = await screen.findByRole('dialog', { name: 'Remove this value?' });
    expect(m.deleteValuation).not.toHaveBeenCalled();
    await user.click(within(ask).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(m.deleteValuation).toHaveBeenCalledWith(9));
  });

  test('removing a contribution asks first', async () => {
    m.listContributions.mockResolvedValue([{ id: 4, holdingId: 1, kind: 'monthly', amountCents: 10000, effectiveFrom: '2026-01-01' }]);
    m.deleteContribution.mockResolvedValue(undefined);
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Manage' }));
    await user.click(await screen.findByRole('button', { name: 'Remove' }));
    const ask = await screen.findByRole('dialog', { name: 'Remove this contribution?' });
    expect(m.deleteContribution).not.toHaveBeenCalled();
    await user.click(within(ask).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(m.deleteContribution).toHaveBeenCalledWith(4));
  });

  test('deleting a holding asks first', async () => {
    m.deleteHolding.mockResolvedValue(undefined);
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Manage' }));
    await user.click(await screen.findByRole('button', { name: 'Delete holding' }));
    const ask = await screen.findByRole('dialog', { name: 'Delete "Trading 212 ETFs"?' });
    expect(m.deleteHolding).not.toHaveBeenCalled();
    await user.click(within(ask).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(m.deleteHolding).toHaveBeenCalledWith(1));
  });

  test('a changed holding, a typed contribution or a typed value asks before closing', async () => {
    renderPage();
    const user = userEvent.setup();
    const asksThenDiscard = async () => {
      await user.keyboard('{Escape}');
      expect(await screen.findByRole('dialog', { name: 'Discard changes?' })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Discard' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    };
    await user.click(await screen.findByRole('button', { name: 'Manage' }));
    await user.type(screen.getByRole('textbox', { name: 'Name' }), ' 2');
    await asksThenDiscard();
    await user.click(screen.getByRole('button', { name: 'Manage' }));
    await user.type(screen.getByRole('textbox', { name: 'Contribution amount (€)' }), '50');
    await asksThenDiscard();
    await user.click(screen.getByRole('button', { name: 'Update value' }));
    await user.type(screen.getByRole('textbox', { name: 'Current value (€)' }), '50');
    await asksThenDiscard();
  });

  test('a saved holding closes without asking', async () => {
    m.updateHolding.mockResolvedValue(etf);
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Manage' }));
    await user.type(screen.getByRole('textbox', { name: 'Name' }), ' 2');
    await user.click(screen.getByRole('button', { name: 'Save holding' }));
    await waitFor(() => expect(m.updateHolding).toHaveBeenCalled());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('the gain is signed and colored', async () => {
    m.investmentsReport.mockResolvedValue({
      holdings: [row, { ...row, holding: { ...etf, id: 2, name: 'Losing' }, gainCents: -3600, gainPct: -0.0327 }],
    });
    renderPage();
    const [up, down] = await screen.findAllByRole('article');
    expect(within(up).getByText(/\+36,00/)).toHaveStyle({ color: 'var(--mm-pos)' });
    expect(within(down).getByText(/^-36,00/)).toHaveStyle({ color: 'var(--mm-neg)' });
  });

  test('a holding with one month of history shows bars instead of a lone dot', async () => {
    m.investmentsReport.mockResolvedValue({ holdings: [{ ...row, series: [row.series[1]] }] });
    renderPage();
    const bars = await screen.findByTestId('single-month');
    expect(bars).toHaveTextContent('November 2026');
    expect(bars).toHaveTextContent(/Put in.*1\D?100,00/);
    expect(bars).toHaveTextContent(/Value.*1\D?136,00/);
  });

  test('the split lists each part with its amount and share', async () => {
    m.investmentsReport.mockResolvedValue({
      holdings: [row, { ...row, holding: { ...etf, id: 2, name: 'Aforro', type: 'savings_certificate' }, latest: { ...row.latest!, valueCents: 340800 } }],
    });
    renderPage();
    const list = await screen.findByRole('list', { name: 'Split by holding' });
    const items = within(list).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent(/Aforro.*3\D?408,00.*75\s?%/);
    expect(items[1]).toHaveTextContent(/Trading 212 ETFs.*1\D?136,00.*25\s?%/);
  });

  test('without holdings the empty page offers to add one', async () => {
    m.investmentsReport.mockResolvedValue({ holdings: [] });
    renderPage();
    const empty = await screen.findByTestId('no-holdings');
    await userEvent.setup().click(within(empty).getByRole('button', { name: 'Add your first holding' }));
    expect(screen.getByRole('dialog', { name: /Add holding/ })).toBeInTheDocument();
  });

  test('what is typed while a holding is being saved still counts as unsaved', async () => {
    let finish!: (h: unknown) => void;
    m.updateHolding.mockReturnValue(new Promise((r) => { finish = r; }));
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Manage' }));
    const name = screen.getByRole('textbox', { name: 'Name' });
    await user.type(name, 'A');
    await user.click(screen.getByRole('button', { name: 'Save holding' }));
    await user.type(name, 'B');
    finish(etf);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save holding' })).toBeEnabled());
    // Stays open without asking anything by itself: a question would interrupt the typing.
    await screen.findByText('Holding saved');
    await act(() => new Promise((r) => { setTimeout(r, 50); }));
    expect(screen.queryByRole('dialog', { name: 'Discard changes?' })).toBeNull();
    await user.keyboard('{Escape}');
    expect(await screen.findByRole('dialog', { name: 'Discard changes?' })).toBeInTheDocument();
  });
});

test('the value chart can be read as a table, and the donuts are left to their lists', async () => {
  renderPage();
  const table = await screen.findByRole('table', { name: 'Value vs money put in: Trading 212 ETFs' });
  expect(within(table).getAllByRole('row')[2]).toHaveTextContent(/November 2026.*1\D?100,00.*1\D?136,00.*estimated/);
  const list = screen.getByRole('list', { name: 'Split by holding' });
  expect(list.parentElement!.querySelector('.recharts-responsive-container')!.closest('[aria-hidden="true"]')).toBeInTheDocument();
});
