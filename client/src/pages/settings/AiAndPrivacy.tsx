import { Button, Group, Pill, Switch, Text, TextInput, Title } from '@mantine/core';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../api';
import { useConfirm } from '../../ui/dialogs';
import { ErrorText } from '../../ui/ErrorText';
import { useInvalidate } from '../../useInvalidate';
import { SectionCard } from './SectionCard';

export function AiAndPrivacy() {
  const invalidate = useInvalidate();
  const settings = useQuery({ queryKey: ['settings'], queryFn: api.getSettings });
  const [pattern, setPattern] = useState('');
  const update = useMutation({ mutationFn: (v: Parameters<typeof api.updateSettings>[0]) => api.updateSettings(v), onSuccess: () => invalidate('settings') });
  const { ask, dialog } = useConfirm();
  const s = settings.data;
  const addPattern = () => {
    const p = pattern.trim().toUpperCase();
    if (!s || !p) return;
    if (s.transferPatterns.includes(p)) setPattern('');
    else update.mutate({ transferPatterns: [...s.transferPatterns, p] }, { onSuccess: () => setPattern('') });
  };
  return (
    <SectionCard title="AI and privacy">
      {dialog}
      <ErrorText error={settings.error ?? update.error} />
      {s && (
        <>
          <Switch
            label="Use AI for transactions no rule covers"
            description={s.aiConfigured ? 'API key configured.' : 'No API key — add it to .env (ANTHROPIC_API_KEY) and restart.'}
            checked={s.aiEnabled}
            onChange={(e) => update.mutate({ aiEnabled: e.currentTarget.checked })}
          />
          <Title order={3} fz="1rem" mt="lg" mb={4}>Never sent to the AI</Title>
          <Text size="sm" c="dimmed" mb="sm">Transfers whose description matches these words stay on this computer, because they usually contain names.</Text>
          <Group gap="xs" mb="sm">
            {s.transferPatterns.map((p) => (
              <Pill
                key={p}
                size="md"
                withRemoveButton
                disabled={update.isPending}
                removeButtonProps={{ 'aria-label': `Remove ${p}`, 'aria-hidden': false, tabIndex: 0 }}
                onRemove={() => ask({
                  title: `Remove "${p}"?`,
                  message: 'Transactions with this word can then be sent to the AI.',
                  confirmLabel: 'Remove',
                  onConfirm: () => update.mutate({ transferPatterns: s.transferPatterns.filter((x) => x !== p) }),
                })}
              >
                {p}
              </Pill>
            ))}
            {s.transferPatterns.length === 0 && <Text size="sm" c="dimmed">No words yet.</Text>}
          </Group>
          <form onSubmit={(e) => { e.preventDefault(); addPattern(); }}>
            <Group gap="xs" align="end">
              <TextInput label="New word" size="xs" value={pattern} onChange={(e) => setPattern(e.currentTarget.value)} />
              <Button type="submit" variant="gradient" size="xs" disabled={!pattern.trim() || update.isPending}>Add word</Button>
            </Group>
          </form>
        </>
      )}
    </SectionCard>
  );
}
