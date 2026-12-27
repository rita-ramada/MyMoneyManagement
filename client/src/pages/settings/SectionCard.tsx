import { Card, Group, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { CardTitle } from '../../ui/CardTitle';

interface Props { title: string; hint?: string; action?: ReactNode; children: ReactNode }

export function SectionCard({ title, hint, action, children }: Props) {
  return (
    <Card>
      <Group justify="space-between" mb="xs" wrap="nowrap">
        <CardTitle flush>{title}</CardTitle>
        {action}
      </Group>
      {hint && <Text size="sm" c="dimmed" mb="sm">{hint}</Text>}
      {children}
    </Card>
  );
}
