import type { CategoryKind } from '@mmm/shared/src/types';
import { Button, Group, Menu, Select, Text, TextInput } from '@mantine/core';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../api';
import { CategoryDot } from '../../ui/CategoryDot';
import { ErrorText } from '../../ui/ErrorText';
import { showDone } from '../../ui/toast';
import { useInvalidate } from '../../useInvalidate';
import { InlineRename, RowMenu } from './rows';
import { SectionCard } from './SectionCard';

const KINDS: { value: CategoryKind; label: string }[] = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'transfer', label: 'Transfer' },
];
const kindLabel = (k: CategoryKind) => KINDS.find((x) => x.value === k)!.label;

function AddCategory({ onDone }: { onDone: () => void }) {
  const invalidate = useInvalidate();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CategoryKind>('expense');
  const create = useMutation({
    mutationFn: (c: { name: string; kind: CategoryKind }) => api.createCategory(c),
    onSuccess: (_saved, c) => { invalidate('categories'); onDone(); showDone('Category added', c.name); },
  });
  return (
    <form className="add-form" onSubmit={(e) => { e.preventDefault(); if (name.trim()) create.mutate({ name: name.trim(), kind }); }}>
      <Group gap="xs" align="end">
        <TextInput label="New category" size="xs" required autoFocus value={name} onChange={(e) => setName(e.currentTarget.value)} />
        <Select label="Kind" size="xs" w={130} allowDeselect={false} data={KINDS} value={kind} onChange={(v) => { if (v) setKind(v as CategoryKind); }} />
        <Button type="submit" variant="gradient" size="xs" disabled={!name.trim() || create.isPending}>Add category</Button>
      </Group>
      <ErrorText error={create.error} save="Add category" />
    </form>
  );
}

export function Categories() {
  const invalidate = useInvalidate();
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.listCategories });
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<number | null>(null);
  // Kept per category: a mutation only remembers its last call.
  const [failure, setFailure] = useState<{ id: number; name: string; error: unknown } | null>(null);
  const forget = (id: number) => setFailure((f) => (f?.id === id ? null : f));
  const update = useMutation({
    mutationFn: ({ id, ...c }: { id: number; name: string; kind: CategoryKind }) => api.updateCategory(id, c),
    onMutate: ({ id }) => forget(id),
    onError: (error, { id, name }) => setFailure({ id, name, error }),
    // Names and kinds feed the reports too.
    onSuccess: (_data, saved) => {
      invalidate('categories', 'spending');
      setRenaming((current) => (current === saved.id ? null : current));
      showDone('Category saved', saved.name);
    },
  });
  return (
    <SectionCard
      title="Categories"
      hint="Transfer categories are left out of income and expense totals."
      action={<Button variant="default" size="xs" aria-expanded={adding} onClick={() => setAdding(!adding)}>{adding ? 'Close' : '+ New category'}</Button>}
    >
      {adding && <AddCategory onDone={() => setAdding(false)} />}
      <ErrorText error={categories.error} retry />
      <ErrorText error={failure?.error} failed={`${failure?.name} not saved`} />
      <ul className="list">
        {categories.data?.map((c) => (
          <li key={c.id} className="settings-row">
            {renaming === c.id
              ? <InlineRename name={c.name} saving={update.isPending} onSave={(name) => update.mutate({ id: c.id, name, kind: c.kind })} onCancel={() => { forget(c.id); setRenaming(null); }} />
              : (
                <>
                  <Group gap={8} wrap="nowrap"><CategoryDot categoryId={c.id} /><Text span size="sm" fw={600}>{c.name}</Text></Group>
                  <Text span size="sm" c="dimmed">{kindLabel(c.kind)}</Text>
                  <RowMenu name={c.name}>
                    <Menu.Item onClick={() => setRenaming(c.id)}>Rename</Menu.Item>
                    <Menu.Divider />
                    <Menu.Label>Kind</Menu.Label>
                    {KINDS.filter((k) => k.value !== c.kind).map((k) => (
                      <Menu.Item key={k.value} onClick={() => update.mutate({ id: c.id, name: c.name, kind: k.value })}>
                        {`Change to ${k.label.toLowerCase()}`}
                      </Menu.Item>
                    ))}
                  </RowMenu>
                </>
              )}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
