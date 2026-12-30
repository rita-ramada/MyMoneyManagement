import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api';
import App from '../App';
import { renderWithProviders } from '../test-utils';
import { NAV_BOTTOM, NAV_MAIN } from './nav';

vi.mock('../api', async (orig) => {
  const real = await orig<typeof import('../api')>();
  return { ...real, api: Object.fromEntries(Object.keys(real.api).map((k) => [k, vi.fn()])) };
});
const m = api as unknown as Record<string, ReturnType<typeof vi.fn>>;

beforeEach(() => {
  for (const f of Object.values(m)) { f.mockReset(); f.mockResolvedValue([]); }
  m.spendingReport.mockResolvedValue({
    month: '2026-11', byCategory: [], totalExpenseCents: 0, totalIncomeCents: 0, investedCents: 0,
    uncategorizedCount: 0, paidCents: 0, topMerchants: [], last12: [],
  });
  m.getSettings.mockResolvedValue({ transferPatterns: [], aiEnabled: false, aiConfigured: false });
  m.investmentsReport.mockResolvedValue({ holdings: [] });
  m.listTransactions.mockResolvedValue({ rows: [], total: 0 });
});

const rail = () => within(screen.getByRole('navigation', { name: 'Main' }));

describe('AppLayout', () => {
  test.each(['/', '/spending', '/settings'])('%s sits in the shared centered 1200px column', (route) => {
    renderWithProviders(<App />, { route });
    expect(screen.getByTestId('page-column')).toHaveStyle({ maxWidth: '1200px', marginLeft: 'auto', marginRight: 'auto' });
  });

  test('marks the active route in the rail', () => {
    renderWithProviders(<App />, { route: '/spending' });
    expect(rail().getByRole('link', { name: 'Spending' })).toHaveAttribute('aria-current', 'page');
    expect(rail().getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current');
  });

  test('Home is the page at /', async () => {
    renderWithProviders(<App />, { route: '/' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Overview' })).toBeInTheDocument();
  });

  test('Spending lives at /spending', async () => {
    renderWithProviders(<App />, { route: '/spending' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Spending' })).toBeInTheDocument();
  });

  test('every nav item is a link in the rail, with its full label', () => {
    renderWithProviders(<App />, { route: '/' });
    for (const item of [...NAV_MAIN, ...NAV_BOTTOM]) {
      expect(rail().getByRole('link', { name: item.label })).toHaveAttribute('href', item.to);
    }
    expect(NAV_MAIN.map((i) => i.label)).toEqual(['Home', 'Spending', 'Transactions', 'Investments', 'Net worth']);
    expect(NAV_BOTTOM.map((i) => i.label)).toEqual(['Import', 'Settings']);
  });

  test('the menu is glass, over shapes that only decorate', () => {
    renderWithProviders(<App />, { route: '/' });
    expect(screen.getByRole('navigation', { name: 'Main' }).querySelector('.glass')).toBeInTheDocument();
    expect(screen.getByTestId('backdrop')).toHaveAttribute('aria-hidden', 'true');
  });

  test('the shapes stay put when changing pages', async () => {
    renderWithProviders(<App />, { route: '/net-worth' });
    const before = screen.getByTestId('backdrop').outerHTML;
    await userEvent.click(rail().getByRole('link', { name: 'Spending' }));
    expect(rail().getByRole('link', { name: 'Spending' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('backdrop').outerHTML).toBe(before);
  });

  test('the toggle switches to dark and back', async () => {
    renderWithProviders(<App />, { route: '/' });
    await userEvent.click(rail().getByRole('button', { name: 'Switch to dark' }));
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-mantine-color-scheme', 'dark'));
    await userEvent.click(rail().getByRole('button', { name: 'Switch to light' }));
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-mantine-color-scheme', 'light'));
  });
});

describe('keyboard and screen reader', () => {
  test('the first Tab offers to skip the menu', async () => {
    renderWithProviders(<App />, { route: '/spending' });
    await userEvent.tab();
    const skip = screen.getByRole('link', { name: 'Skip to content' });
    expect(skip).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('main')).toHaveFocus();
  });

  test('each page has its own title, and following a link moves focus to its heading', async () => {
    renderWithProviders(<App />, { route: '/' });
    await waitFor(() => expect(document.title).toBe('Overview · MyMoneyManagement'));
    expect(document.body).toHaveFocus(); // not on the first page: nothing was followed yet
    await userEvent.click(rail().getByRole('link', { name: 'Net worth' }));
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Net worth' })).toHaveFocus());
    expect(document.title).toBe('Net worth · MyMoneyManagement');
  });
});
