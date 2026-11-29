import { Group, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { NotificationsBell } from './NotificationsBell';

interface Props { title: string; actions?: ReactNode }

/** Page title on the left; the notifications bell and the page's actions on the right. */
export function PageHeader({ title, actions }: Props) {
  return (
    <Group justify="space-between" mb="lg" wrap="nowrap">
      <Title order={1} fz="1.6rem">{title}</Title>
      <Group gap="sm" wrap="nowrap">
        <NotificationsBell />
        {actions}
      </Group>
    </Group>
  );
}
