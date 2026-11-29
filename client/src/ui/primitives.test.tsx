import { screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { formatEuros } from '../format';
import { renderWithProviders } from '../test-utils';
import { categoryColor } from './categoryColor';
import { HeroCard } from './HeroCard';
import { Money } from './Money';
import { Sparkline } from './Sparkline';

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

describe('categoryColor', () => {
  test('is stable by id and neutral for null', () => {
    expect(categoryColor(1)).toBe('#7c5cff');
    expect(categoryColor(9)).toBe('#7c5cff');
    expect(categoryColor(2)).toBe('#22d3ee');
    expect(categoryColor(null)).toBe('#9ca3af');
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
    expect(screen.getByText(norm(formatEuros(100)))).toBeInTheDocument();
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
