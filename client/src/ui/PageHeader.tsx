import { Button, Group, Title } from '@mantine/core';
import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { NotificationsBell } from './NotificationsBell';

interface Props { title: string; actions?: ReactNode }

/**
 * The same top bar on every page: title on the left; on the right the page's own
 * actions, then the bell, then "+ Import CSV" — so the last two never move.
 */
export function PageHeader({ title, actions }: Props) {
  const navigate = useNavigate();
  const { pathname, key } = useLocation();
  const onImportPage = pathname === '/import';
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { document.title = `${title} · MyMoneyManagement`; }, [title]);
  // The link that was followed is gone or behind us, so the new page's heading takes focus.
  // 'default' is the page the app was opened on, where the browser's own start is right.
  const followedLink = useRef(key !== 'default').current;
  useEffect(() => { if (followedLink) heading.current?.focus({ preventScroll: true }); }, [followedLink]);
  return (
    // Wraps on narrow screens so the header never makes the page wider than the phone.
    <Group justify="space-between" mb="md" gap="sm" className="page-header">
      <Title order={1} fz={24} fw={400} lh={1.2} ref={heading} tabIndex={-1} style={{ outline: 'none' }}>{title}</Title>
      <Group gap="sm" ml="auto">
        {actions}
        <NotificationsBell />
        <Button h={44} disabled={onImportPage} onClick={() => navigate('/import')}>
          + Import CSV
        </Button>
      </Group>
    </Group>
  );
}
