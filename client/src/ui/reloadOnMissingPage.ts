const KEY = 'mm-reloaded-at';
const LOOP_MS = 10_000;

/**
 * Pages load on demand, and each build renames their files. A tab left open across a new build
 * would ask for a file that is gone; reloading picks up the new names.
 */
export function reloadOnMissingPage(reload: () => void): () => void {
  const onError = () => {
    const last = Number(sessionStorage.getItem(KEY));
    if (Date.now() - last < LOOP_MS) return;
    sessionStorage.setItem(KEY, String(Date.now()));
    reload();
  };
  window.addEventListener('vite:preloadError', onError);
  return () => window.removeEventListener('vite:preloadError', onError);
}
