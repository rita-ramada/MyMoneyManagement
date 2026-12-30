import { Button, Skeleton } from '@mantine/core';
import { IconAlertTriangle, IconPlugConnectedX, IconRefresh } from '@tabler/icons-react';
import { Component, useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api';
import { NAV_BOTTOM, NAV_MAIN } from './nav';
import { PageHeader } from './PageHeader';
import { PageMessage } from './PageMessage';

const reload = () => window.location.reload();

/** What browsers say when a page's file can't be fetched (Chrome and Edge, Firefox, Safari). */
const isMissingFile = (e: Error) => /dynamically imported module|importing a module script failed|unable to preload/i.test(e.message);

/** Page files come from the app itself, so ask it: no answer means it is stopped, otherwise the page's file has to be asked for afresh. */
function MissingFile() {
  const [state, setState] = useState<'asking' | 'stopped' | 'running'>('asking');
  const [tried, setTried] = useState(false);
  const ask = useCallback(() => api.health().then(() => 'running' as const, () => 'stopped' as const), []);
  useEffect(() => {
    let live = true;
    void ask().then((s) => { if (live) setState(s); });
    return () => { live = false; };
  }, [ask]);
  if (state === 'asking') return <Skeleton height={320} radius="lg" />;
  if (state === 'running') {
    return (
      <PageMessage role="alert" icon={IconRefresh} title="This page needs a reload" text="The app was updated or restarted since you opened it.">
        <Button variant="gradient" onClick={reload}>Reload</Button>
      </PageMessage>
    );
  }
  return (
    <PageMessage role="alert" icon={IconPlugConnectedX} title="The app isn't running" text={`${tried ? 'Still no answer. ' : ''}Open start.bat again and keep its window open, then try again.`}>
      {/* Reloading while it is still stopped would swap this message for the browser's own error page. */}
      <Button variant="gradient" onClick={() => void ask().then((s) => { if (s === 'running') reload(); else setTried(true); })}>Try again</Button>
    </PageMessage>
  );
}

function Crashed() {
  const home = useLocation().pathname === '/';
  return (
    <PageMessage
      role="alert"
      icon={IconAlertTriangle}
      title="This page couldn't be shown"
      text="Something went wrong on this page. Your saved data is not affected, and the rest of the app still works."
    >
      {!home && <Button component={Link} to="/" variant="default">Go to Home</Button>}
      <Button variant="gradient" leftSection={<IconRefresh size={16} />} onClick={reload}>Reload this page</Button>
    </PageMessage>
  );
}

function Header() {
  const { pathname } = useLocation();
  return <PageHeader title={[...NAV_MAIN, ...NAV_BOTTOM].find((i) => i.to === pathname)?.label ?? 'Something went wrong'} />;
}

interface Props { children: ReactNode; fallback: (error: Error) => ReactNode }

class Boundary extends Component<Props, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: unknown) { return { error: error instanceof Error ? error : new Error(String(error)) }; }

  render() { return this.state.error ? this.props.fallback(this.state.error) : this.props.children; }
}

/** Keeps the menu, and an import in progress, when a page fails or can't be loaded. Another page gets a fresh try. */
export function PageErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <Boundary
      key={useLocation().pathname}
      fallback={(error) => (
        <>
          {/* The top bar may be what crashed. */}
          <Boundary fallback={() => null}><Header /></Boundary>
          {isMissingFile(error) ? <MissingFile /> : <Crashed />}
        </>
      )}
    >
      {children}
    </Boundary>
  );
}
