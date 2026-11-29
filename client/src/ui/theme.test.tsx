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
