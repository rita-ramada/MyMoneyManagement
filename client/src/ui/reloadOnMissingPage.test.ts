import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { api, AppNotRunningError } from '../api';
import { reloadOnMissingPage } from './reloadOnMissingPage';

const missing = async () => {
  window.dispatchEvent(new Event('vite:preloadError'));
  await new Promise((r) => { setTimeout(r); });
};
let reload: ReturnType<typeof vi.fn<() => void>>;
let stop: () => void;
beforeEach(() => {
  sessionStorage.clear();
  vi.spyOn(api, 'health').mockResolvedValue({ ok: true });
  reload = vi.fn<() => void>();
  stop = reloadOnMissingPage(reload);
});
afterEach(() => { stop(); vi.restoreAllMocks(); });

test('a page file replaced by a new build reloads the app, but never in a loop', async () => {
  await missing();
  await missing();
  expect(reload).toHaveBeenCalledTimes(1);
});

test('a later new build reloads again', async () => {
  await missing();
  const later = Date.now() + 60_000;
  vi.spyOn(Date, 'now').mockReturnValue(later);
  await missing();
  expect(reload).toHaveBeenCalledTimes(2);
});

test("with the app stopped it stays, because reloading would show the browser's own error page", async () => {
  vi.mocked(api.health).mockRejectedValueOnce(new AppNotRunningError());
  await missing();
  expect(reload).not.toHaveBeenCalled();
  // Not counted as a reload: once the app is back, a missing file is noticed straight away.
  await missing();
  expect(reload).toHaveBeenCalledTimes(1);
});

test('turned off while waiting for the answer, it does not reload', async () => {
  window.dispatchEvent(new Event('vite:preloadError'));
  stop();
  await new Promise((r) => { setTimeout(r); });
  expect(reload).not.toHaveBeenCalled();
});
