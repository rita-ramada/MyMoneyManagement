import { ActionIcon, Box, Button, Group, Indicator, Popover, Stack, Text, ThemeIcon } from '@mantine/core';
import { IconBell, IconBuildingBank, IconCircleCheck, IconClock, IconTag } from '@tabler/icons-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications, type AppNotification } from './notifications';

const ICONS: Record<AppNotification['id'], typeof IconBell> = {
  uncategorized: IconTag,
  'stale-import': IconClock,
  'no-imports': IconClock,
  'no-accounts': IconBuildingBank,
};

export function NotificationsBell() {
  const { items, failed } = useNotifications();
  const [opened, setOpened] = useState(false);
  const navigate = useNavigate();
  const n = items.length;

  return (
    <Popover opened={opened} onChange={setOpened} position="bottom-end" width={300} shadow="lg" radius="lg">
      {/* The button itself is the target, so aria-expanded and aria-haspopup land on it. */}
      <Indicator color="red" label={n} size={16} disabled={n === 0} offset={4}>
        <Popover.Target>
          <ActionIcon variant="default" size="lg" aria-label={n > 0 ? `Notifications, ${n} waiting` : 'Notifications'} onClick={() => setOpened((o) => !o)}>
            <IconBell size={18} stroke={1.8} />
          </ActionIcon>
        </Popover.Target>
      </Indicator>
      <Popover.Dropdown p="xs">
        <Group justify="space-between" px="xs" py={4}>
          <Text fw={700} size="sm">Notifications</Text>
          {n > 0 && <Text c="dimmed" size="xs">{n}</Text>}
        </Group>
        {failed && <Text c="dimmed" size="sm" p="xs">Couldn't check</Text>}
        {!failed && n === 0 && (
          <Group gap="xs" p="xs" c="var(--mm-pos)">
            <IconCircleCheck size={18} />
            <Text fw={600} size="sm">All caught up</Text>
          </Group>
        )}
        {n > 0 && (
          <Stack gap={2}>
            {items.map((item) => {
              const Icon = ICONS[item.id];
              return (
                <Group key={item.id} wrap="nowrap" gap="sm" p="xs" align="center">
                  <ThemeIcon variant="light" color={item.tone === 'violet' ? 'violet' : 'yellow'} radius="md" size={30}>
                    <Icon size={16} />
                  </ThemeIcon>
                  <Box style={{ flex: 1, minWidth: 0 }}>
                    <Text fw={600} size="sm">{item.title}</Text>
                    <Text c="dimmed" size="xs">{item.detail}</Text>
                  </Box>
                  <Button variant="subtle" size="compact-sm" onClick={() => { setOpened(false); navigate(item.to); }}>
                    {item.actionLabel}
                  </Button>
                </Group>
              );
            })}
          </Stack>
        )}
      </Popover.Dropdown>
    </Popover>
  );
}
