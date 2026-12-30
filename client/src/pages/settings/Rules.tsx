import type { Rule } from '@mmm/shared/src/types';
import { ActionIcon, Button, Group, Text, TextInput } from '@mantine/core';
import { IconPencil, IconSearch, IconTrash } from '@tabler/icons-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../api';
import { MATCH_LABEL, RuleModal, type RuleDraft } from '../../components/RuleModal';
import { CategoryIcon } from '../../ui/CategoryIcon';
import { useConfirm } from '../../ui/dialogs';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorText } from '../../ui/ErrorText';
import { showDone } from '../../ui/toast';
import { useInvalidate } from '../../useInvalidate';
import { SectionCard } from './SectionCard';

/** "Café" and "CAFE" match: merchant keys are stored without accents. */
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function Rules() {
  const invalidate = useInvalidate();
  const rules = useQuery({ queryKey: ['rules'], queryFn: api.listRules });
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.listCategories });
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<RuleDraft | null>(null);
  const remove = useMutation({
    mutationFn: (r: Rule) => api.deleteRule(r.id),
    onSuccess: (_nothing, r) => { invalidate('rules'); showDone('Rule deleted', r.merchantKey); },
  });
  const { ask, dialog } = useConfirm();
  const names = new Map(categories.data?.map((c) => [c.id, c.name]));
  // Rules written by hand first: they are few and cover the most.
  const all = (rules.data ?? [])
    .map((r) => ({ ...r, category: names.get(r.categoryId) ?? '?' }))
    .sort((a, b) => Number(a.matchType === 'exact') - Number(b.matchType === 'exact'));
  const wanted = fold(search);
  const shown = all.filter((r) => fold(r.merchantKey).includes(wanted) || fold(r.category).includes(wanted));
  return (
    <SectionCard
      title="Rules"
      hint="Correcting a transaction's category teaches the app a rule for that merchant. Add your own to cover many descriptions at once, like everything that contains MB WAY."
      action={<Button variant="default" size="xs" disabled={!categories.data} onClick={() => setDraft({ text: '', categoryId: null })}>+ Add rule</Button>}
    >
      {draft && categories.data && <RuleModal draft={draft} categories={categories.data} onClose={() => setDraft(null)} />}
      {dialog}
      <ErrorText error={rules.error ?? categories.error} retry />
      <ErrorText error={remove.error} failed="Not deleted" />
      {rules.data?.length === 0 && <EmptyState message="No rules yet. Correcting a category creates one, or add your own." />}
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
                <div style={{ overflowWrap: 'anywhere' }}>
                  {r.matchType !== 'exact' && <Text span size="sm" c="dimmed">{MATCH_LABEL[r.matchType]} </Text>}
                  <Text span size="sm" fw={600}>{r.merchantKey}</Text>
                </div>
                <Group gap={8} wrap="nowrap"><CategoryIcon categoryId={r.categoryId} /><Text span size="sm">{r.category}</Text></Group>
                <ActionIcon variant="subtle" color="gray" disabled={!categories.data} aria-label={`Edit rule for ${r.merchantKey}`} onClick={() => setDraft({ rule: r })}><IconPencil size={16} /></ActionIcon>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  aria-label={`Delete rule for ${r.merchantKey}`}
                  onClick={() => ask({
                    title: `Delete the rule for "${r.merchantKey}"?`,
                    message: "Transactions keep the category they have now. This can't be undone.",
                    onConfirm: () => remove.mutate(r),
                  })}
                >
                  <IconTrash size={16} />
                </ActionIcon>
              </li>
            ))}
          </ul>
        </>
      )}
    </SectionCard>
  );
}
