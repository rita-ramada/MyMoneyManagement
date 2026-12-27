import { ActionIcon, Group, Text, TextInput } from '@mantine/core';
import { IconSearch, IconTrash } from '@tabler/icons-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../api';
import { CategoryDot } from '../../ui/CategoryDot';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorText } from '../../ui/ErrorText';
import { useInvalidate } from '../../useInvalidate';
import { SectionCard } from './SectionCard';

/** "Café" and "CAFE" match: merchant keys are stored without accents. */
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function LearnedRules() {
  const invalidate = useInvalidate();
  const rules = useQuery({ queryKey: ['rules'], queryFn: api.listRules });
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.listCategories });
  const [search, setSearch] = useState('');
  const remove = useMutation({ mutationFn: (id: number) => api.deleteRule(id), onSuccess: () => invalidate('rules') });
  const names = new Map(categories.data?.map((c) => [c.id, c.name]));
  const all = (rules.data ?? []).map((r) => ({ ...r, category: names.get(r.categoryId) ?? '?' }));
  const wanted = fold(search);
  const shown = all.filter((r) => fold(r.merchantKey).includes(wanted) || fold(r.category).includes(wanted));
  return (
    <SectionCard title="Learned rules" hint="Correcting a transaction's category teaches the app to use it for that merchant next time.">
      <ErrorText error={rules.error ?? remove.error} />
      {rules.data?.length === 0 && <EmptyState message="No rules yet. Correcting a category creates one." />}
      {all.length > 0 && (
        <>
          <Group gap="sm" mb="xs">
            <TextInput
              aria-label="Search rules"
              placeholder="Merchant or category…"
              leftSection={<IconSearch size={16} />}
              style={{ flex: 1, minWidth: 180 }}
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
            />
            <Text size="sm" c="dimmed" role="status">{wanted ? `${shown.length} of ${all.length}` : `${all.length} rule${all.length === 1 ? '' : 's'}`}</Text>
          </Group>
          {shown.length === 0 && <EmptyState message={`No rules match "${search.trim()}".`} />}
          <ul className="list rules-list">
            {shown.map((r) => (
              <li key={r.id} className="settings-row">
                <Text span size="sm" fw={600} style={{ overflowWrap: 'anywhere' }}>{r.merchantKey}</Text>
                <Group gap={8} wrap="nowrap"><CategoryDot categoryId={r.categoryId} /><Text span size="sm">{r.category}</Text></Group>
                <ActionIcon variant="subtle" color="gray" aria-label={`Delete rule for ${r.merchantKey}`} onClick={() => remove.mutate(r.id)}><IconTrash size={16} /></ActionIcon>
              </li>
            ))}
          </ul>
        </>
      )}
    </SectionCard>
  );
}
