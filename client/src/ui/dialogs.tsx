import { Button, Group, Modal, Text } from '@mantine/core';
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';

interface Question {
  title: string;
  /** What is lost. */
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
}
interface ConfirmProps extends Question { opened: boolean; cancelLabel?: string; onCancel: () => void }

/** Inside a FormDialog it stacks on top, so Escape closes only the question. */
function ConfirmDialog({ opened, title, message, confirmLabel = 'Delete', cancelLabel = 'Cancel', onConfirm, onCancel }: ConfirmProps) {
  return (
    <Modal stackId={useId()} opened={opened} onClose={onCancel} title={title} centered closeButtonProps={{ 'aria-label': 'Close' }}>
      <Text size="sm" c="dimmed" mb="md">{message}</Text>
      <Group justify="flex-end">
        <Button variant="default" onClick={onCancel}>{cancelLabel}</Button>
        {/* Still clickable while fading out: a double click must not confirm twice. */}
        <Button color="red" onClick={() => { if (opened) onConfirm(); }}>{confirmLabel}</Button>
      </Group>
    </Modal>
  );
}

/** Asks before a delete: call `ask` from the button, and render `dialog`. */
export function useConfirm(): { ask: (q: Question) => void; dialog: ReactNode } {
  // The question stays while the dialog fades out.
  const [question, setQuestion] = useState<Question | null>(null);
  const [opened, setOpened] = useState(false);
  return {
    ask: (q) => { setQuestion(q); setOpened(true); },
    dialog: question && (
      <ConfirmDialog
        {...question}
        opened={opened}
        onCancel={() => setOpened(false)}
        onConfirm={() => { setOpened(false); question.onConfirm(); }}
      />
    ),
  };
}

/**
 * Whether a form's values differ from when it opened, or was last saved.
 * `markSaved` marks the values of the render it comes from, so take it when submitting.
 */
export function useDirty(values: unknown): { dirty: boolean; markSaved: () => void } {
  const now = JSON.stringify(values);
  const [saved, setSaved] = useState(now);
  return { dirty: now !== saved, markSaved: () => setSaved(now) };
}

interface Guard { requestClose: () => void; report: (id: string, dirty: boolean) => void }
const GuardContext = createContext<Guard | null>(null);

/** For a form in a FormDialog: reports unsaved changes, and returns what its Cancel button should do. */
export function useCloseGuard(dirty: boolean): () => void {
  const guard = useContext(GuardContext);
  const id = useId();
  const report = guard?.report;
  useEffect(() => {
    report?.(id, dirty);
    return () => report?.(id, false);
  }, [report, id, dirty]);
  return guard?.requestClose ?? (() => {});
}

interface FormDialogProps { opened: boolean; title: string; onClose: () => void; size?: string; children: ReactNode }

/** A dialog around a form. Leaving it with unsaved changes asks first. */
export function FormDialog({ opened, title, onClose, size, children }: FormDialogProps) {
  const [asking, setAsking] = useState(false);
  const changed = useRef(new Set<string>());
  const report = useRef<Guard['report']>((id, dirty) => {
    if (dirty) changed.current.add(id); else changed.current.delete(id);
  }).current;
  // Mantine only returns focus from a dialog that isn't stacked and stays mounted.
  useEffect(() => {
    if (!opened) return;
    const opener = document.activeElement;
    return () => {
      setAsking(false);
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, [opened]);
  const requestClose = () => { if (changed.current.size > 0) setAsking(true); else onClose(); };
  return (
    <Modal.Stack>
      <Modal stackId="form" opened={opened} onClose={requestClose} title={title} size={size} centered closeButtonProps={{ 'aria-label': 'Close' }}>
        <GuardContext.Provider value={{ requestClose, report }}>{children}</GuardContext.Provider>
      </Modal>
      <ConfirmDialog
        opened={opened && asking}
        title="Discard changes?"
        message="What you changed here hasn't been saved."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onCancel={() => setAsking(false)}
        onConfirm={() => { setAsking(false); onClose(); }}
      />
    </Modal.Stack>
  );
}
