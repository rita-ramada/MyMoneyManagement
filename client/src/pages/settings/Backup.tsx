import { Button, Text } from '@mantine/core';
import { useMutation } from '@tanstack/react-query';
import { api } from '../../api';
import { ErrorText } from '../../ui/ErrorText';
import { SectionCard } from './SectionCard';

export function Backup() {
  const backup = useMutation({ mutationFn: () => api.backup() });
  return (
    <SectionCard title="Backup" hint="Saves a copy of the whole database on this computer.">
      <Button variant="default" onClick={() => backup.mutate()} loading={backup.isPending}>Back up database</Button>
      {backup.data && <Text size="sm" mt="sm" role="status" style={{ overflowWrap: 'anywhere' }}>Saved to <code>{backup.data.file}</code></Text>}
      <ErrorText error={backup.error} failed="Not backed up" />
    </SectionCard>
  );
}
