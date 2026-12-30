import type { Account } from '@mmm/shared/src/types';
import { ActionIcon, Button, Group, Text, TextInput } from '@mantine/core';
import { IconPencil } from '@tabler/icons-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../../api';
import { formatEuros, todayIso } from '../../format';
import { ErrorText } from '../../ui/ErrorText';
import { showDone } from '../../ui/toast';
import { DateField, EuroInput } from '../../ui/fields';
import { useInvalidate } from '../../useInvalidate';
import { SectionCard } from './SectionCard';

interface FieldsProps {
  name: string; setName: (v: string) => void;
  cents: number | null; setCents: (v: number | null) => void;
  date: string; setDate: (v: string) => void;
  /** A new account may leave the balance empty, meaning 0. */
  balanceRequired?: boolean;
}

function AccountFields({ name, setName, cents, setCents, date, setDate, balanceRequired }: FieldsProps) {
  return (
    <>
      <TextInput label="Account name" size="xs" required value={name} onChange={(e) => setName(e.currentTarget.value)} />
      <EuroInput label="Opening balance (€)" size="xs" w={140} allowNegative required={balanceRequired} cents={cents} onChange={setCents} />
      <DateField label="Opening balance date" size="xs" w={150} required value={date} onChange={setDate} />
    </>
  );
}

function EditAccount({ account, onDone }: { account: Account; onDone: () => void }) {
  const invalidate = useInvalidate();
  const [name, setName] = useState(account.name);
  const [cents, setCents] = useState<number | null>(account.openingBalanceCents);
  const [date, setDate] = useState(account.openingBalanceDate);
  const save = useMutation({
    mutationFn: () => api.updateAccount(account.id, {
      name: name.trim(), bankProfileId: account.bankProfileId, openingBalanceCents: cents!, openingBalanceDate: date,
    }),
    onSuccess: () => { invalidate('accounts', 'netWorth'); onDone(); showDone('Account saved', name.trim()); },
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (name.trim() && cents !== null) save.mutate(); }}>
      <Group gap="xs" align="end">
        <AccountFields name={name} setName={setName} cents={cents} setCents={setCents} date={date} setDate={setDate} balanceRequired />
        <Button type="submit" size="xs" disabled={!name.trim() || cents === null || save.isPending}>Save account</Button>
        <Button variant="default" size="xs" onClick={onDone}>Cancel</Button>
      </Group>
      <ErrorText error={save.error} save="Save account" />
    </form>
  );
}

function AddAccount({ onDone }: { onDone: () => void }) {
  const invalidate = useInvalidate();
  const [name, setName] = useState('');
  const [cents, setCents] = useState<number | null>(null);
  const [date, setDate] = useState(todayIso());
  const create = useMutation({
    mutationFn: (v: Parameters<typeof api.createAccount>[0]) => api.createAccount(v),
    onSuccess: (_saved, v) => { setName(''); setCents(null); invalidate('accounts', 'netWorth'); onDone(); showDone('Account added', v.name); },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    create.mutate({ name: name.trim(), bankProfileId: null, openingBalanceCents: cents ?? 0, openingBalanceDate: date });
  };
  return (
    <div className="add-form">
      <form onSubmit={submit}>
        <Group gap="xs" align="end">
          <AccountFields name={name} setName={setName} cents={cents} setCents={setCents} date={date} setDate={setDate} />
          <Button type="submit" size="xs" disabled={!name.trim() || create.isPending}>Add account</Button>
        </Group>
      </form>
      <ErrorText error={create.error} save="Add account" />
    </div>
  );
}

export function Accounts() {
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: api.listAccounts });
  const [editing, setEditing] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const none = accounts.data?.length === 0;
  return (
    <SectionCard
      title="Accounts"
      hint="The opening balance is what the account held at the start of that day, before any transactions on it."
      action={!none && <Button variant="default" size="xs" aria-expanded={adding} onClick={() => setAdding(!adding)}>{adding ? 'Close' : '+ New account'}</Button>}
    >
      <ErrorText error={accounts.error} retry />
      {(adding || none) && <AddAccount onDone={() => setAdding(false)} />}
      <ul className="list">
        {accounts.data?.map((a) => (
          <li key={a.id}>
            {editing === a.id ? <EditAccount account={a} onDone={() => setEditing(null)} /> : (
              <div className="settings-row">
                <div className="settings-pair">
                  <Text span fw={600} size="sm">{a.name}</Text>
                  <Text span size="sm" c="dimmed" className="num">Opening {formatEuros(a.openingBalanceCents)} on {a.openingBalanceDate}</Text>
                </div>
                <ActionIcon variant="subtle" color="gray" aria-label={`Edit ${a.name}`} onClick={() => setEditing(a.id)}><IconPencil size={16} /></ActionIcon>
              </div>
            )}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
