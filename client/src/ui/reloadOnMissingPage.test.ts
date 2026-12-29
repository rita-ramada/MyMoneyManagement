import { expect, test, vi } from 'vitest';
import { reloadOnMissingPage } from './reloadOnMissingPage';

test('a page file replaced by a new build reloads the app, but never in a loop', () => {
  const reload = vi.fn();
  const stop = reloadOnMissingPage(reload);
  window.dispatchEvent(new Event('vite:preloadError'));
  window.dispatchEvent(new Event('vite:preloadError'));
  expect(reload).toHaveBeenCalledTimes(1);
  stop();
});

test('a later new build reloads again', () => {
  vi.useFakeTimers({ now: Date.now() + 60_000 });
  const reload = vi.fn();
  const stop = reloadOnMissingPage(reload);
  window.dispatchEvent(new Event('vite:preloadError'));
  expect(reload).toHaveBeenCalledTimes(1);
  stop();
  vi.useRealTimers();
});
