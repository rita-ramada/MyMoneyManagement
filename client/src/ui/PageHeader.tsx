import { Button, Group, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { NotificationsBell } from './NotificationsBell';

interface Props { title: string; actions?: ReactNode }

/**
 * The same top bar on every page: title on the left; on the right the page's own
 * actions, then the bell, then "+ Import CSV" — so the last two never move.
 */
export function PageHeader({ title, actions }: Props) {
  const navigate = useNavigate();
  const onImportPage = useLocation().pathname === '/import';
  return (
    <Group justify="space-between" mb="lg" wrap="nowrap">
      <Title order={1} fz="1.6rem">{title}</Title>
      <Group gap="sm" wrap="nowrap">
        {actions}
        <NotificationsBell />
        <Button variant="gradient" disabled={onImportPage} onClick={() => navigate('/import')}>
          + Import CSV
        </Button>
      </Group>
    </Group>
  );
}
