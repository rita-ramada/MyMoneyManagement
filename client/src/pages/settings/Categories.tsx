import type { Category, CategoryInput, CategoryKind } from '@mmm/shared/src/types';
import { Button, Group, Menu, Select, Text, TextInput } from '@mantine/core';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../api';
import { CategoryIcon } from '../../ui/CategoryIcon';
import { CATEGORY_ICONS, iconKey } from '../../ui/categoryIcons';
import { ErrorText } from '../../ui/ErrorText';
import { showDone } from '../../ui/toast';
import { useInvalidate } from '../../useInvalidate';
import { IconDialog } from './IconPicker';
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
  const [icon, setIcon] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const Icon = CATEGORY_ICONS[iconKey(icon)].icon;
  const create = useMutation({
    mutationFn: (c: CategoryInput) => api.createCategory(c),
    onSuccess: (_saved, c) => { invalidate('categories'); onDone(); showDone('Category added', c.name); },
  });
  return (
    <form className="add-form" onSubmit={(e) => { e.preventDefault(); if (name.trim()) create.mutate({ name: name.trim(), kind, ...(icon && { icon }) }); }}>
      <Group gap="xs" align="end">
        <TextInput label="New category" size="xs" required autoFocus value={name} onChange={(e) => setName(e.currentTarget.value)} />
        <Select label="Kind" size="xs" w={130} allowDeselect={false} data={KINDS} value={kind} onChange={(v) => { if (v) setKind(v as CategoryKind); }} />
        <Button variant="default" size="xs" leftSection={<Icon size={16} stroke={1.8} aria-hidden="true" />} onClick={() => setChoosing(true)}>
          {icon ? 'Change icon' : 'Choose icon'}
        </Button>
        <Button type="submit" size="xs" disabled={!name.trim() || create.isPending}>Add category</Button>
      </Group>
      <ErrorText error={create.error} save="Add category" />
      <IconDialog opened={choosing} title="Choose an icon" value={icon} onPick={(key) => { setIcon(key); setChoosing(false); }} onClose={() => setChoosing(false)} />
    </form>
  );
}

export function Categories() {
  const invalidate = useInvalidate();
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.listCategories });
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<number | null>(null);
  // The category stays while the dialog fades out.
  const [iconFor, setIconFor] = useState<Category | null>(null);
  const [choosing, setChoosing] = useState(false);
  // Kept per category: a mutation only remembers its last call.
  const [failure, setFailure] = useState<{ id: number; name: string; error: unknown } | null>(null);
  const forget = (id: number) => setFailure((f) => (f?.id === id ? null : f));
  const update = useMutation({
    mutationFn: ({ id, ...c }: CategoryInput & { id: number }) => api.updateCategory(id, c),
    onMutate: ({ id }) => forget(id),
    onError: (error, { id, name }) => setFailure({ id, name, error }),
    // Names and kinds feed the reports too.
    onSuccess: (_data, saved) => {
      invalidate('categories', 'spending');
      setRenaming((current) => (current === saved.id ? null : current));
      if (saved.icon) setChoosing(false);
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
      {!choosing && <ErrorText error={failure?.error} failed={`${failure?.name} not saved`} />}
      {iconFor && (
        <IconDialog
          opened={choosing}
          title={`Icon for ${iconFor.name}`}
          value={iconKey(iconFor.icon)}
          error={failure?.id === iconFor.id ? failure.error : null}
          onPick={(icon) => update.mutate({ id: iconFor.id, name: iconFor.name, kind: iconFor.kind, icon })}
          onClose={() => { forget(iconFor.id); setChoosing(false); }}
        />
      )}
      <ul className="list">
        {categories.data?.map((c) => (
          <li key={c.id} className="settings-row">
            {renaming === c.id
              ? <InlineRename name={c.name} saving={update.isPending} onSave={(name) => update.mutate({ id: c.id, name, kind: c.kind })} onCancel={() => { forget(c.id); setRenaming(null); }} />
              : (
                <>
                  <Group gap={8} wrap="nowrap"><CategoryIcon categoryId={c.id} /><Text span size="sm" fw={600}>{c.name}</Text></Group>
                  <Text span size="sm" c="dimmed">{kindLabel(c.kind)}</Text>
                  <RowMenu name={c.name}>
                    <Menu.Item onClick={() => setRenaming(c.id)}>Rename</Menu.Item>
                    <Menu.Item onClick={() => { forget(c.id); setIconFor(c); setChoosing(true); }}>Change icon</Menu.Item>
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
