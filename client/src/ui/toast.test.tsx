import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { renderWithProviders } from '../test-utils';
import { showDone } from './toast';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => vi.useRealTimers());
const show = (title: string, detail?: string) => act(() => { showDone(title, detail); vi.advanceTimersByTime(50); });
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

test('says what happened in a polite live region, then goes away', () => {
  renderWithProviders(<p>PAGE</p>);
  show('Transaction saved', 'CORNER BAKERY');
  expect(screen.getByText('CORNER BAKERY')).toBeInTheDocument();
  const text = screen.getByText('Transaction saved');
  expect(text.closest('[aria-live]')).toHaveAttribute('aria-live', 'polite');
  expect(screen.queryByRole('alert')).toBeNull();
  wait(4000);
  expect(screen.getByText('Transaction saved')).toBeInTheDocument();
  wait(2000);
  wait(500); // fading out
  expect(screen.queryByText('Transaction saved')).toBeNull();
});

test('the newest replaces the last one', () => {
  renderWithProviders(<p>PAGE</p>);
  show('First');
  show('Second');
  wait(500);
  expect(screen.queryByText('First')).toBeNull();
  expect(screen.getByText('Second')).toBeInTheDocument();
});

test('stays while the pointer or focus is on it', () => {
  renderWithProviders(<p>PAGE</p>);
  show('Saved');
  const close = screen.getByRole('button', { name: 'Close message' });
  act(() => close.focus());
  wait(9000);
  expect(screen.getByText('Saved')).toBeInTheDocument();
  act(() => close.blur());
  wait(6000);
  wait(500);
  expect(screen.queryByText('Saved')).toBeNull();
  show('Again');
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Close message' }).parentElement!);
  wait(9000);
  expect(screen.getByText('Again')).toBeInTheDocument();
});

test('can be closed', () => {
  renderWithProviders(<p>PAGE</p>);
  show('Saved');
  fireEvent.click(screen.getByRole('button', { name: 'Close message' }));
  wait(500);
  expect(screen.queryByText('Saved')).toBeNull();
});
