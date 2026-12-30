import { QueryClient } from '@tanstack/react-query';
import { ApiError, AppNotRunningError } from './api';

/** Asking again can't help: the app is stopped, or it already explained why not. */
const isFinal = (e: Error) => e instanceof AppNotRunningError || (e instanceof ApiError && e.explained);

export function createQueryClient(): QueryClient {
  // 'always': the server is on this computer, so having no internet must not hold requests back.
  return new QueryClient({
    defaultOptions: {
      queries: { refetchOnWindowFocus: false, networkMode: 'always', retry: (failures, e) => failures < 1 && !isFinal(e) },
      mutations: { networkMode: 'always' },
    },
  });
}
