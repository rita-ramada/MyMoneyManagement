import { afterEach, expect, test, vi } from 'vitest';
import { api, ApiError, AppNotRunningError } from './api';

const answer = (r: Partial<Response>) => vi.stubGlobal('fetch', vi.fn().mockResolvedValue(r));
afterEach(() => vi.unstubAllGlobals());

test('no answer means the app is not running', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
  await expect(api.listAccounts()).rejects.toBeInstanceOf(AppNotRunningError);
});

test('an answer cut off halfway means it stopped too', async () => {
  answer({ ok: true, status: 200, json: () => Promise.reject(new TypeError('network error')) });
  await expect(api.listAccounts()).rejects.toBeInstanceOf(AppNotRunningError);
});

test("the app's own explanation is kept", async () => {
  answer({ ok: false, status: 409, statusText: 'Conflict', json: () => Promise.resolve({ error: 'That name is taken' }) });
  await expect(api.listAccounts()).rejects.toMatchObject({ message: 'That name is taken', explained: true });
});

test('a failure without an explanation is marked as unexpected', async () => {
  answer({ ok: false, status: 500, statusText: 'Internal Server Error', json: () => Promise.reject(new SyntaxError('<')) });
  const e = await api.listAccounts().catch((x: unknown) => x);
  expect(e).toBeInstanceOf(ApiError);
  expect(e).toMatchObject({ message: '500 Internal Server Error', explained: false });
});

test('an answer that is not JSON is unexpected', async () => {
  answer({ ok: true, status: 200, json: () => Promise.reject(new SyntaxError('Unexpected token <')) });
  await expect(api.listAccounts()).rejects.toMatchObject({ explained: false });
});
