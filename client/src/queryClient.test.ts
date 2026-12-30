import { afterEach, expect, test, vi } from 'vitest';
import { ApiError, AppNotRunningError } from './api';
import { createQueryClient } from './queryClient';

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

const tries = async (error: Error) => {
  vi.useFakeTimers();
  const queryFn = vi.fn().mockRejectedValue(error);
  const done = createQueryClient().fetchQuery({ queryKey: ['x'], queryFn, retry: createQueryClient().getDefaultOptions().queries?.retry }).catch(() => {});
  await vi.runAllTimersAsync();
  await done;
  return queryFn.mock.calls.length;
};

test('a stopped app is reported at once; only a passing hiccup is tried again', async () => {
  expect(await tries(new AppNotRunningError())).toBe(1);
  expect(await tries(new ApiError(404, 'Not there'))).toBe(1);
  expect(await tries(new ApiError(500, '500', false))).toBe(2);
});

test('works without an internet connection: the app is on this computer', () => {
  const { queries, mutations } = createQueryClient().getDefaultOptions();
  expect(queries?.networkMode).toBe('always');
  expect(mutations?.networkMode).toBe('always');
});
