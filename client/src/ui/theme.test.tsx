import { Button, DEFAULT_THEME, Select, TextInput } from '@mantine/core';
import { screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { renderWithProviders } from '../test-utils';
import indexHtml from '../../index.html?raw';
import { cssVariablesResolver, theme } from './theme';

test('defaults to the light color scheme even when the OS prefers dark', () => {
  const original = window.matchMedia;
  window.matchMedia = ((q: string) => ({
    matches: q.includes('dark'), media: q, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  try {
    renderWithProviders(<Button>Hi</Button>);
    expect(document.documentElement).toHaveAttribute('data-mantine-color-scheme', 'light');
  } finally {
    window.matchMedia = original;
  }
});

test('primary color shade 6 is #34568b', () => {
  expect(theme.primaryColor).toBe('brand');
  expect(theme.colors!.brand![6]).toBe('#34568b');
});

test('cards are very round, controls are pills', () => {
  expect(theme.radius).toMatchObject({ md: '14px', lg: '34px', xl: '99px' });
  for (const name of ['Button', 'ActionIcon', 'Badge'] as const) {
    expect(theme.components![name]!.defaultProps).toMatchObject({ radius: 'xl' });
  }
  const { container } = renderWithProviders(<><TextInput label="Name" /><Select label="Kind" data={['a']} /></>);
  const wrappers = [...container.querySelectorAll<HTMLElement>('.mantine-Input-wrapper')];
  expect(wrappers.map((w) => w.style.getPropertyValue('--input-radius'))).toEqual(Array(2).fill('var(--mantine-radius-xl)'));
});

test('Mantine surfaces use the theme card and border colors (not Mantine dark grey)', () => {
  for (const name of ['Card', 'Popover', 'Menu'] as const) {
    const styles = theme.components![name]!.styles as Record<string, Record<string, string>>;
    const part = name === 'Card' ? styles.root : styles.dropdown;
    expect(part).toMatchObject({ backgroundColor: 'var(--mm-card)', borderColor: 'var(--mm-border)' });
  }
});

test('buttons take their text color with their background, so dark mode has dark on pale blue', () => {
  renderWithProviders(<><Button>Save</Button><Button color="red">Delete</Button></>);
  const vars = (name: string) => screen.getByRole('button', { name }).style;
  expect(vars('Save').getPropertyValue('--button-bg')).toBe('var(--mm-btn)');
  expect(vars('Save').getPropertyValue('--button-color')).toBe('var(--mm-on-btn)');
  expect(vars('Delete').getPropertyValue('--button-bg')).toBe('var(--mantine-color-red-filled)');
});

test('hover on default controls uses our colors, not Mantine grey', () => {
  const { dark } = cssVariablesResolver(DEFAULT_THEME);
  expect(dark['--mantine-color-default-hover']).toBe(dark['--mm-hover']);
});

describe('index.html before the app loads', () => {
  const runInlineScript = () => new Function(/<script>([\s\S]*?)<\/script>/.exec(indexHtml)![1])();

  test('a saved dark choice is applied, with the theme page color', () => {
    localStorage.setItem('mm-color-scheme', 'dark');
    runInlineScript();
    expect(document.documentElement).toHaveAttribute('data-mantine-color-scheme', 'dark');
    expect(indexHtml).toContain(`background: ${cssVariablesResolver(DEFAULT_THEME).dark['--mm-body']};`);
  });

  test('without a saved choice nothing changes', () => {
    runInlineScript();
    expect(document.documentElement).not.toHaveAttribute('data-mantine-color-scheme');
  });
});

describe('text contrast (WCAG AA, 4.5:1)', () => {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const toHex = (channels: number[]) => `#${channels.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
  const luminance = (hex: string) => {
    const [r, g, b] = rgb(hex).map((c) => c / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const schemes: Record<'light' | 'dark', Record<string, string>> = cssVariablesResolver(DEFAULT_THEME);
  const pairs = [
    ...['--mm-text', '--mm-muted', '--mm-pos', '--mm-neg', '--mm-accent-text', '--mantine-color-placeholder']
      .flatMap((text) => ['--mm-card', '--mm-body'].map((on) => [text, on])),
    ['--mm-accent-text', '--mm-accent-soft'],
    ['--mm-warn-text', '--mm-warn-bg'],
    ['--mm-on-btn', '--mm-btn'],
    ...[1, 2, 3, 4, 5, 6].map((n) => [`--rank-on-${n}`, `--rank-${n}`]),
  ];
  // Not --mm-chart-accent: the approved apricot is 2.6:1 on white. What it shows is always written out too.
  test.each(['light', 'dark'] as const)('%s: chart colors stand out from the card (3:1)', (s) => {
    for (const mark of ['--mm-chart-main', '--mm-chart-soft']) {
      expect(contrast(schemes[s][mark], schemes[s]['--mm-card'])).toBeGreaterThanOrEqual(3);
    }
  });
  test('white on selected dates and page numbers in dark mode', () => {
    expect(contrast(schemes.dark['--mantine-color-brand-filled'], '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });
  /** The see-through color as it looks on top of another. */
  const over = (rgba: string, behind: string) => {
    const [r, g, b, alpha] = rgba.match(/[\d.]+/g)!.map(Number);
    return toHex(rgb(behind).map((c, i) => [r, g, b][i] * alpha + c * (1 - alpha)));
  };
  test.each((['light', 'dark'] as const).flatMap((s) => ['--mm-body', '--mm-shape-1', '--mm-shape-2', '--mm-shape-3'].map((behind) => [s, behind] as const)))(
    '%s: text on glass over %s', (s, behind) => {
      const glass = over(schemes[s]['--mm-glass'], schemes[s][behind]);
      for (const text of ['--mm-text', '--mm-glass-muted', '--mm-accent-text', '--mm-neg']) {
        expect(contrast(schemes[s][text], glass)).toBeGreaterThanOrEqual(4.5);
      }
    });
  test('white on the red buttons, and while hovered', () => {
    for (const red of ['--mantine-color-red-filled', '--mantine-color-red-filled-hover']) {
      expect(contrast(schemes.light[red], '#ffffff')).toBeGreaterThanOrEqual(4.5);
    }
  });
  test.each((['light', 'dark'] as const).flatMap((s) => pairs.map(([text, on]) => [s, text, on] as const)))('%s: %s on %s', (s, text, on) => {
    expect(contrast(schemes[s][text], schemes[s][on])).toBeGreaterThanOrEqual(4.5);
  });
});
