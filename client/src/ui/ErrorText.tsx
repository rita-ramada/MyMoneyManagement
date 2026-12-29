import { Button, Group, Text } from '@mantine/core';
import { IconAlertCircle, IconPlugConnectedX, IconRefresh } from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError, AppNotRunningError } from '../api';

interface Props {
  error: unknown;
  /** Offers "Try again": `true` loads everything on the page that failed. */
  retry?: true | (() => void);
  /** For a form: the button to press again. What was typed must still be there. */
  save?: string;
  /** What didn't happen, when it isn't a form: "Not deleted". */
  failed?: string;
}

function RetryButton({ retry }: { retry: true | (() => void) }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const failedOnes = { type: 'active' as const, predicate: (q: { state: { status: string } }) => q.state.status === 'error' };
  const press = async () => {
    if (retry !== true) { retry(); return; }
    setBusy(true);
    await qc.refetchQueries(failedOnes);
    setBusy(false);
    // When it worked this button goes away, and focus with it.
    if (qc.getQueryCache().findAll(failedOnes).length === 0) document.getElementById('content')?.focus({ preventScroll: true });
  };
  return (
    <Button variant="default" size="xs" loading={busy} leftSection={<IconRefresh size={14} />} onClick={() => void press()} style={{ flex: 'none' }}>
      Try again
    </Button>
  );
}

function wording(error: unknown, save?: string, failed?: string): { title: string; help?: string; technical?: string } {
  const what = failed ?? (save && 'Not saved');
  const titled = (s: string) => (what ? `${what}: ${s[0].toLowerCase()}${s.slice(1)}` : s);
  if (error instanceof AppNotRunningError) {
    return {
      title: titled("The app isn't running"),
      help: save
        ? `Open start.bat again, then press ${save}. What you typed stays here.`
        : 'Open start.bat again and keep its window open, then try again.',
    };
  }
  if (error instanceof ApiError && error.explained) return { title: error.message };
  return {
    title: titled('Something went wrong in the app'),
    help: 'Try again. If it keeps happening, close the start.bat window and open it again.',
    technical: error instanceof Error ? error.message : String(error),
  };
}

/** The one place that puts a failure into words. */
export function ErrorText({ error, retry, save, failed }: Props) {
  if (!error) return null;
  const { title, help, technical } = wording(error, save, failed);
  const Icon = error instanceof AppNotRunningError ? IconPlugConnectedX : IconAlertCircle;
  return (
    <Group role="alert" className="error-box" gap="sm" wrap="nowrap">
      <Icon size={20} stroke={1.8} aria-hidden="true" color="var(--mm-neg)" style={{ flex: 'none' }} />
      <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
        <Text size="sm" fw={600}>{title}</Text>
        {help && <Text size="sm" c="dimmed">{help}</Text>}
        {technical && <Text size="xs" c="dimmed">{technical}</Text>}
      </div>
      {retry && <RetryButton retry={retry} />}
    </Group>
  );
}
