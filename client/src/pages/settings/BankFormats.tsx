import type { BankProfile } from '@mmm/shared/src/types';
import { Menu, Text } from '@mantine/core';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../api';
import { useConfirm } from '../../ui/dialogs';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorText } from '../../ui/ErrorText';
import { showDone } from '../../ui/toast';
import { useInvalidate } from '../../useInvalidate';
import { InlineRename, RowMenu } from './rows';
import { SectionCard } from './SectionCard';

export function BankFormats() {
  const invalidate = useInvalidate();
  const profiles = useQuery({ queryKey: ['bankProfiles'], queryFn: api.listBankProfiles });
  const [renaming, setRenaming] = useState<number | null>(null);
  const rename = useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) => {
      const { id: _id, ...rest } = profiles.data!.find((x) => x.id === id)!;
      return api.updateBankProfile(id, { ...rest, name });
    },
    onMutate: (): void => remove.reset(),
    onSuccess: (_saved, { name }) => { invalidate('bankProfiles'); setRenaming(null); showDone('Bank format saved', name); },
  });
  const remove = useMutation({
    mutationFn: (p: BankProfile) => api.deleteBankProfile(p.id),
    onMutate: (): void => rename.reset(),
    onSuccess: (_nothing, p) => { invalidate('bankProfiles', 'accounts'); showDone('Bank format deleted', p.name); },
  });
  const { ask, dialog } = useConfirm();
  return (
    <SectionCard title="Bank formats" hint="How to read each bank's CSV: which column holds the date, the description and the amount.">
      {dialog}
      <ErrorText error={profiles.error} retry />
      <ErrorText error={rename.error} failed="Not saved" />
      <ErrorText error={remove.error} failed="Not deleted" />
      {profiles.data?.length === 0 && <EmptyState message="None yet. One is saved the first time you import a CSV from a bank." />}
      <ul className="list">
        {profiles.data?.map((p) => (
          <li key={p.id} className="settings-row">
            {renaming === p.id
              ? <InlineRename name={p.name} saving={rename.isPending} onSave={(name) => rename.mutate({ id: p.id, name })} onCancel={() => { rename.reset(); setRenaming(null); }} />
              : (
                <>
                  <Text span size="sm" fw={600}>{p.name}</Text>
                  <RowMenu name={p.name}>
                    <Menu.Item onClick={() => setRenaming(p.id)}>Rename</Menu.Item>
                    <Menu.Item
                      color="red"
                      onClick={() => ask({
                        title: `Delete "${p.name}"?`,
                        message: "You'll map the columns again the next time you import from this bank. This can't be undone.",
                        onConfirm: () => remove.mutate(p),
                      })}
                    >
                      Delete
                    </Menu.Item>
                  </RowMenu>
                </>
              )}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
