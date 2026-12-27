import type { Account } from '@mmm/shared/src/types';
import { ActionIcon, Button, Text } from '@mantine/core';
import { IconPencil } from '@tabler/icons-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../../api';
import { formatEuros, parseEurosToCents, todayIso } from '../../format';
import { ErrorText } from '../../ui/ErrorText';
import { useInvalidate } from '../../useInvalidate';
import { SectionCard } from './SectionCard';

function EditAccount({ account, onDone }: { account: Account; onDone: () => void }) {
  const invalidate = useInvalidate();
  const [name, setName] = useState(account.name);
  const [balance, setBalance] = useState((account.openingBalanceCents / 100).toFixed(2).replace('.', ','));
  const [date, setDate] = useState(account.openingBalanceDate);
  const cents = parseEurosToCents(balance);
  const save = useMutation({
    mutationFn: () => api.updateAccount(account.id, {
      name: name.trim(), bankProfileId: account.bankProfileId, openingBalanceCents: cents!, openingBalanceDate: date,
    }),
    onSuccess: () => { invalidate('accounts', 'netWorth'); onDone(); },
  });
  return (
    <form className="row" onSubmit={(e) => { e.preventDefault(); if (name.trim() && cents !== null) save.mutate(); }}>
      <label>Name<input aria-label="Edit account name" value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label>Opening balance (€)<input aria-label="Edit opening balance (€)" inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} /></label>
      <label>On<input aria-label="Edit opening balance date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <Button type="submit" size="xs" disabled={!name.trim() || cents === null || save.isPending}>Save account</Button>
      <Button variant="default" size="xs" onClick={onDone}>Cancel</Button>
      <ErrorText error={save.error} />
    </form>
  );
}

function AddAccount({ onDone }: { onDone: () => void }) {
  const invalidate = useInvalidate();
  const [name, setName] = useState('');
  const [balance, setBalance] = useState('');
  const [date, setDate] = useState(todayIso());
  const cents = parseEurosToCents(balance || '0');
  const create = useMutation({
    mutationFn: (v: Parameters<typeof api.createAccount>[0]) => api.createAccount(v),
    onSuccess: () => { setName(''); setBalance(''); invalidate('accounts', 'netWorth'); onDone(); },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || cents === null) return;
    create.mutate({ name: name.trim(), bankProfileId: null, openingBalanceCents: cents, openingBalanceDate: date });
  };
  return (
    <div className="add-form">
      <form onSubmit={submit} className="row">
        <label>Account name<input aria-label="Account name" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Opening balance (€)<input aria-label="Opening balance (€)" inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} /></label>
        <label>Opening balance date<input aria-label="Opening balance date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <Button type="submit" size="xs" disabled={!name.trim() || cents === null || create.isPending}>Add account</Button>
      </form>
      <ErrorText error={create.error} />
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
      <ErrorText error={accounts.error} />
      {(adding || none) && <AddAccount onDone={() => setAdding(false)} />}
      <ul className="list">
        {accounts.data?.map((a) => (
          <li key={a.id}>
            {editing === a.id ? <EditAccount account={a} onDone={() => setEditing(null)} /> : (
              <div className="settings-row">
                <Text span fw={600} size="sm">{a.name}</Text>
                <Text span size="sm" c="dimmed" className="num">Opening {formatEuros(a.openingBalanceCents)} on {a.openingBalanceDate}</Text>
                <ActionIcon variant="subtle" color="gray" aria-label={`Edit ${a.name}`} onClick={() => setEditing(a.id)}><IconPencil size={16} /></ActionIcon>
              </div>
            )}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
