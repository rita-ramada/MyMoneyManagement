import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api';
import { renderWithProviders } from '../test-utils';
import { ringParts } from './ring';
import { RingList, SpendingRing } from './SpendingRing';

vi.mock('../api', async (orig) => {
  const real = await orig<typeof import('../api')>();
  return { ...real, api: { ...real.api, listCategories: vi.fn() } };
});
beforeEach(() => {
  vi.mocked(api.listCategories).mockResolvedValue([
    { id: 1, name: 'Groceries', kind: 'expense', icon: 'cart' }, { id: 2, name: 'Fees', kind: 'expense', icon: 'receipt' },
  ]);
});

const parts = ringParts([
  { categoryId: 1, name: 'Groceries', cents: 9300, prevCents: 8942 },
  { categoryId: 2, name: 'Fees', cents: 700, prevCents: 0 },
]);
const many = ringParts(Array.from({ length: 8 }, (_, i) => ({ categoryId: i + 1, name: `Cat ${i + 1}`, cents: 800 - i * 50, prevCents: 100 })));
const slices = () => [...screen.getByTestId('ring').querySelectorAll('circle')];

describe('SpendingRing', () => {
  test('one slice per part, colored biggest first, only for sighted people', () => {
    renderWithProviders(<SpendingRing parts={many}>centre</SpendingRing>);
    expect(slices().map((s) => s.getAttribute('stroke'))).toEqual([1, 2, 3, 4, 5, 6].map((n) => `var(--rank-${n})`));
    expect(screen.getByTestId('ring')).toHaveAttribute('aria-hidden', 'true');
  });

  test('a slice big enough for it carries its icon', async () => {
    renderWithProviders(<SpendingRing parts={parts}>centre</SpendingRing>);
    const icons = () => [...screen.getByTestId('ring').querySelectorAll('[data-icon]')].map((e) => e.getAttribute('data-icon'));
    await waitFor(() => expect(icons()).toEqual(['cart'])); // Fees has 7%
  });

  test('a single category is a closed ring', () => {
    renderWithProviders(<SpendingRing parts={parts.slice(0, 1).map((p) => ({ ...p, share: 1 }))}>centre</SpendingRing>);
    expect(slices()).toHaveLength(1);
    expect(slices()[0]).not.toHaveAttribute('stroke-dasharray');
  });
});

describe('RingList', () => {
  const rows = () => within(screen.getByRole('list', { name: 'Spending by category' })).getAllByRole('listitem').map((r) => r.textContent!.replace(/\s/g, ' '));

  test('name, share, change and amount', () => {
    renderWithProviders(<RingList parts={parts} showChange />);
    expect(rows()).toEqual(['Groceries93% · ▲ 4%93,00 €', 'Fees7% · new7,00 €']);
  });

  test('a name that is cut off can be read in full by pointing at it', () => {
    renderWithProviders(<RingList parts={parts} showChange />);
    expect(screen.getByText('Groceries')).toHaveAttribute('title', 'Groceries');
  });

  test('no change while the month is not over', () => {
    renderWithProviders(<RingList parts={parts} showChange={false} />);
    expect(rows()).toEqual(['Groceries93%93,00 €', 'Fees7%7,00 €']);
  });

  test('"Everything else" has dots and never a change', () => {
    renderWithProviders(<RingList parts={many} showChange />);
    expect(rows()[5]).toMatch(/^Everything else\d+%\d/);
    expect(screen.getAllByRole('listitem')[5].querySelector('[data-icon]')).toHaveAttribute('data-icon', 'rest');
  });

  const icon = (row: number) => screen.getAllByRole('listitem')[row].querySelector<HTMLElement>('[data-icon]')!;

  test('a list can start at a later color, and has a name of its own', () => {
    renderWithProviders(<RingList parts={parts} showChange firstRank={5} label="Everything else" />);
    expect(screen.getByRole('list', { name: 'Everything else' })).toBeInTheDocument();
    expect([icon(0), icon(1)].map((i) => i.style.background)).toEqual(['var(--rank-6)', 'var(--rank-6)']);
  });

  test('refunded and unspent categories have no share, nor a color of the ring', () => {
    const none = [
      { ...parts[0], cents: 0, share: 0 },
      { ...parts[1], cents: -1500, share: 0, prevCents: 900 },
    ];
    renderWithProviders(<RingList parts={none} showChange firstRank={null} />);
    expect(rows()).toEqual(['Groceries▼ 100%0,00 €', 'Feesrefunded-15,00 €']);
    expect(icon(0).style.background).toBe('');
  });
});
