import { Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';

interface Props { icon?: ReactNode; message: string; action?: ReactNode }

export function EmptyState({ icon, message, action }: Props) {
  return (
    <Stack align="center" gap="xs" py="lg" ta="center">
      {icon}
      <Text c="dimmed" size="sm">{message}</Text>
      {action}
    </Stack>
  );
}
