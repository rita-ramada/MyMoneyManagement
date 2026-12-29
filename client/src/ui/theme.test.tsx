import { Button, DEFAULT_THEME } from '@mantine/core';
import { describe, expect, test } from 'vitest';
import { renderWithProviders } from '../test-utils';
import indexHtml from '../../index.html?raw';
import { CATEGORY_PALETTE, cssVariablesResolver, theme } from './theme';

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

test('primary color shade 6 is #6d4cff and radius lg is 14px', () => {
  expect(theme.primaryColor).toBe('violet');
  expect(theme.colors!.violet![6]).toBe('#6d4cff');
  expect(theme.radius!.lg).toBe('14px');
});

test('Mantine surfaces use the theme card and border colors (not Mantine dark grey)', () => {
  for (const name of ['Card', 'Popover', 'Menu'] as const) {
    const styles = theme.components![name]!.styles as Record<string, Record<string, string>>;
    const part = name === 'Card' ? styles.root : styles.dropdown;
    expect(part).toMatchObject({ backgroundColor: 'var(--mm-card)', borderColor: 'var(--mm-border)' });
  }
});

test('chart series colors come from the category palette', () => {
  const { variables } = cssVariablesResolver(DEFAULT_THEME);
  CATEGORY_PALETTE.forEach((color, i) => expect(variables[`--series-${i + 1}`]).toBe(color));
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
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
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
  ];
  test('white on the red buttons, and while hovered', () => {
    for (const red of ['--mantine-color-red-filled', '--mantine-color-red-filled-hover']) {
      expect(contrast(schemes.light[red], '#ffffff')).toBeGreaterThanOrEqual(4.5);
    }
  });
  test.each((['light', 'dark'] as const).flatMap((s) => pairs.map(([text, on]) => [s, text, on] as const)))('%s: %s on %s', (s, text, on) => {
    expect(contrast(schemes[s][text], schemes[s][on])).toBeGreaterThanOrEqual(4.5);
  });
});
