import { api } from '../api';

const KEY = 'mm-reloaded-at';
const LOOP_MS = 10_000;

/**
 * Pages load on demand, and each build renames their files. A tab left open across a new build
 * would ask for a file that is gone; reloading picks up the new names.
 * A stopped app can't send the file either, but then PageErrorBoundary explains it.
 */
export function reloadOnMissingPage(reload: () => void): () => void {
  let on = true;
  const onError = async () => {
    const running = await api.health().then(() => true, () => false);
    const last = Number(sessionStorage.getItem(KEY));
    if (!on || !running || Date.now() - last < LOOP_MS) return;
    sessionStorage.setItem(KEY, String(Date.now()));
    reload();
  };
  const listener = () => void onError();
  window.addEventListener('vite:preloadError', listener);
  return () => { on = false; window.removeEventListener('vite:preloadError', listener); };
}
