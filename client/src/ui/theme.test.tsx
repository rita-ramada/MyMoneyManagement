import { Button } from '@mantine/core';
import { expect, test } from 'vitest';
import { renderWithProviders } from '../test-utils';
import { theme } from './theme';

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
