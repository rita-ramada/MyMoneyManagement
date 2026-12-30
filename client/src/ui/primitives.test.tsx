import { screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { formatEuros } from '../format';
import { renderWithProviders } from '../test-utils';
import { rankColor } from './rankColor';
import { BigMoney } from './BigMoney';
import { HeroCard } from './HeroCard';
import { Money } from './Money';
import { Sparkline } from './Sparkline';
import { SplitBar } from './SplitBar';

const norm = (s: string | null) => (s ?? '').replace(/\s/g, ' ');

describe('Money', () => {
  test('colors and signs by sign', () => {
    renderWithProviders(<><Money cents={500} colorBySign /><Money cents={-4800} colorBySign /><Money cents={0} colorBySign /></>);
    expect(screen.getByText(norm(`+${formatEuros(500)}`))).toHaveStyle({ color: 'var(--mm-pos)' });
    expect(screen.getByText(norm(formatEuros(-4800)))).toHaveStyle({ color: 'var(--mm-neg)' });
    expect(screen.getByText(norm(formatEuros(0))).textContent!.startsWith('+')).toBe(false);
  });

  test('without colorBySign has no sign prefix', () => {
    renderWithProviders(<Money cents={500} />);
    expect(screen.getByText(norm(formatEuros(500)))).toBeInTheDocument();
  });
});

describe('rankColor', () => {
  test('one color per place, the sixth and later sharing the last', () => {
    expect(rankColor(0)).toBe('var(--rank-1)');
    expect(rankColor(5)).toBe('var(--rank-6)');
    expect(rankColor(12)).toBe('var(--rank-6)');
  });
});

describe('HeroCard badge', () => {
  test('up', () => {
    renderWithProviders(<HeroCard label="Net worth" cents={1852900} change={{ cents: 43400, pct: 2.4, vsLabel: 'October' }} />);
    expect(norm(screen.getByText(/vs October/).textContent)).toBe(`▲ 2,4% · +${norm(formatEuros(43400))} vs October`);
  });

  test('down', () => {
    renderWithProviders(<HeroCard label="Net worth" cents={100} change={{ cents: -12000, pct: -1.2, vsLabel: 'October' }} />);
    const t = norm(screen.getByText(/vs October/).textContent);
    expect(t.startsWith('▼ 1,2% · ')).toBe(true);
    expect(t).toContain(norm(formatEuros(-12000)));
  });

  test('no pct', () => {
    renderWithProviders(<HeroCard label="Net worth" cents={100} change={{ cents: 50000, pct: null, vsLabel: 'October' }} />);
    expect(norm(screen.getByText(/vs October/).textContent)).toBe(`▲ +${norm(formatEuros(50000))} vs October`);
  });

  test('no change → no badge', () => {
    renderWithProviders(<HeroCard label="Net worth" cents={100} change={null} />);
    expect(screen.queryByText(/vs /)).toBeNull();
    expect(norm(document.body.textContent)).toContain(norm(formatEuros(100)));
  });
});

describe('BigMoney', () => {
  test.each([-123456, 5, 0, 123456789])('%i reads exactly like any other amount', (cents) => {
    const { container } = renderWithProviders(<div data-testid="big"><BigMoney cents={cents} /></div>);
    expect(container.querySelector('[data-testid=big]')!.textContent).toBe(formatEuros(cents));
  });
});

describe('SplitBar', () => {
  const parts = () => [...screen.getByTestId('split-bar').children].map((el) => (el as HTMLElement).style.width);

  test('shows each part of the total', () => {
    renderWithProviders(<SplitBar bankCents={25000} investmentsCents={75000} />);
    expect(parts()).toEqual(['25%', '75%']);
  });

  test.each([[25000, 0], [0, 25000]])('%i and %i: a part with nothing in it is not drawn', (bank, investments) => {
    renderWithProviders(<SplitBar bankCents={bank} investmentsCents={investments} />);
    expect(parts()).toEqual(['100%']);
  });

  test.each([[-100, 75000], [25000, -1], [0, 0]])('%i and %i can not be drawn as parts, so there is no bar', (bank, investments) => {
    renderWithProviders(<SplitBar bankCents={bank} investmentsCents={investments} />);
    expect(screen.queryByTestId('split-bar')).toBeNull();
  });
});

describe('Sparkline', () => {
  test('renders nothing for fewer than 2 points', () => {
    const { rerender } = renderWithProviders(<Sparkline values={[5]} />);
    expect(screen.queryByTestId('sparkline')).toBeNull();
    rerender(<Sparkline values={[1, 3, 2]} />);
    expect(screen.getByTestId('sparkline')).toBeInTheDocument();
  });
});
