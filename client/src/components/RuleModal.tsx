import type { Category, Rule, RuleInput, RuleMatchType, SavedRule } from '@mmm/shared/src/types';
import { Button, Group, Select, Stack, Text, TextInput } from '@mantine/core';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api';
import { categoryOptions } from '../ui/categoryOptions';
import { FormDialog, useCloseGuard, useDirty } from '../ui/dialogs';
import { ErrorText } from '../ui/ErrorText';
import { showDone } from '../ui/toast';
import { useInvalidate } from '../useInvalidate';

export const MATCH_LABEL: Record<RuleMatchType, string> = { contains: 'contains', starts_with: 'starts with', exact: 'is exactly' };

/** A saved rule to edit, or a starting point for a new one. */
export type RuleDraft = { rule: Rule } | { text: string; categoryId: number | null };

interface Props { draft: RuleDraft; categories: Category[]; onClose: () => void }

/** Create or edit a rule, then offer to use it on the transactions already stored. */
export function RuleModal({ draft, categories, onClose }: Props) {
  const [saved, setSaved] = useState<SavedRule | null>(null);
  return (
    <FormDialog opened onClose={onClose} title={saved ? 'Rule saved' : 'rule' in draft ? 'Edit rule' : 'Add rule'}>
      {saved
        ? <ApplyRule saved={saved} onClose={onClose} />
        : <RuleForm draft={draft} categories={categories} onSaved={(rule, text) => { if (rule.applicable > 0) setSaved(rule); else { onClose(); showDone('Rule saved', text); } }} />}
    </FormDialog>
  );
}

function RuleForm({ draft, categories, onSaved }: Omit<Props, 'onClose'> & { onSaved: (rule: SavedRule, text: string) => void }) {
  const invalidate = useInvalidate();
  const editing = 'rule' in draft ? draft.rule : null;
  const [matchType, setMatchType] = useState<RuleMatchType>(editing?.matchType ?? 'contains');
  const [text, setText] = useState('rule' in draft ? draft.rule.merchantKey : draft.text);
  const [categoryId, setCategoryId] = useState<number | null>('rule' in draft ? draft.rule.categoryId : draft.categoryId);
  const cancel = useCloseGuard(useDirty({ matchType, text, categoryId }).dirty);

  const save = useMutation({
    mutationFn: (body: RuleInput) => (editing ? api.updateRule(editing.id, body) : api.createRule(body)),
    onSuccess: (rule, body) => { invalidate('rules'); onSaved(rule, body.text); },
  });
  // Exact rules are only learned from corrections, so the choice shows just for those.
  const types: RuleMatchType[] = editing?.matchType === 'exact' ? ['exact', 'contains', 'starts_with'] : ['contains', 'starts_with'];
  const valid = text.trim() !== '' && categoryId !== null;

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (valid) save.mutate({ matchType, text: text.trim(), categoryId: categoryId! }); }}>
      <Stack gap="sm">
        <Select
          label="Description"
          allowDeselect={false}
          data={types.map((t) => ({ value: t, label: MATCH_LABEL[t] }))}
          value={matchType}
          onChange={(v) => { if (v) setMatchType(v as RuleMatchType); }}
        />
        <TextInput
          label="Text"
          description="Capitals, accents, dates and long numbers are ignored."
          placeholder="MB WAY"
          required
          data-autofocus
          value={text}
          onChange={(e) => setText(e.currentTarget.value)}
        />
        <Select
          label="Category"
          placeholder="Choose a category"
          required
          searchable
          allowDeselect={false}
          data={categoryOptions(categories)}
          value={categoryId === null ? null : String(categoryId)}
          onChange={(v) => setCategoryId(v ? Number(v) : null)}
        />
        <ErrorText error={save.error} save="Save rule" />
        <Group justify="flex-end">
          <Button variant="default" onClick={cancel}>Cancel</Button>
          <Button type="submit" variant="gradient" disabled={!valid || save.isPending}>Save rule</Button>
        </Group>
      </Stack>
    </form>
  );
}

function ApplyRule({ saved, onClose }: { saved: SavedRule; onClose: () => void }) {
  const invalidate = useInvalidate();
  const apply = useMutation({
    mutationFn: (id: number) => api.applyRule(id),
    onSuccess: ({ updated }) => {
      invalidate('transactions', 'spending');
      onClose();
      showDone('Rule applied', `${updated} transaction${updated === 1 ? '' : 's'} changed`);
    },
  });
  const n = saved.applicable;
  return (
    <>
      <Text size="sm">{`Apply to ${n} existing transaction${n === 1 ? '' : 's'}?`}</Text>
      <Text size="sm" c="dimmed" mb="md">Categories you chose by hand stay as they are. Uncategorized transactions get this one.</Text>
      <ErrorText error={apply.error} failed="Not applied" />
      <Group justify="flex-end">
        <Button variant="default" onClick={onClose}>Not now</Button>
        <Button variant="gradient" loading={apply.isPending} onClick={() => apply.mutate(saved.id)}>Apply</Button>
      </Group>
    </>
  );
}
