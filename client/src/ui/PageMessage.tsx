import { Card, Group, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import type { ReactNode } from 'react';

interface Props { icon: Icon; title: string; text: string; role?: 'alert'; children: ReactNode }

/** Fills a page that has nothing else to show; `children` are the ways out. */
export function PageMessage({ icon: Icon, title, text, role, children }: Props) {
  return (
    <Card role={role} py={64}>
      <Stack align="center" gap="sm" ta="center">
        <ThemeIcon variant="light" size={56} radius="xl"><Icon size={28} stroke={1.8} aria-hidden="true" /></ThemeIcon>
        <Title order={2} fz="1.25rem" m={0}>{title}</Title>
        <Text c="dimmed" size="sm" maw={460}>{text}</Text>
        <Group gap="sm" justify="center" mt="xs">{children}</Group>
      </Stack>
    </Card>
  );
}
