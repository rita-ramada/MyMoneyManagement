import { Notifications, notifications } from '@mantine/notifications';
import { IconCheck } from '@tabler/icons-react';

const SHOWN_MS = 5000;

/** Where confirmations appear; its place at phone width is in styles.css. */
export function Toaster() {
  return <Notifications position="bottom-right" containerWidth={340} aria-live="polite" />;
}

/** Confirms a save or delete. The newest replaces the last, so many quick changes don't pile up. */
export function showDone(title: string, detail?: string): void {
  notifications.clean();
  const id = notifications.show({
    title,
    message: detail,
    icon: <IconCheck size={18} stroke={2.4} />,
    className: 'toast',
    role: 'group', // the container announces it; Mantine's default "alert" would interrupt
    autoClose: SHOWN_MS,
    closeButtonProps: { 'aria-label': 'Close message' },
    // Mantine keeps it open under the pointer; this does the same for keyboard focus.
    onFocus: () => notifications.update({ id, title, message: detail, autoClose: false }),
    onBlur: () => notifications.update({ id, title, message: detail, autoClose: SHOWN_MS }),
  });
}
