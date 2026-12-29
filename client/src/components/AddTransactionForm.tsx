import type { Account, Category, Transaction } from '@mmm/shared/src/types';
import { Button, Group, Radio, Select, SimpleGrid, Stack, TextInput } from '@mantine/core';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, type TransactionInput } from '../api';
import { todayIso } from '../format';
import { categoryOptions } from '../ui/categoryOptions';
import { ErrorText } from '../ui/ErrorText';
import { useCloseGuard, useDirty } from '../ui/dialogs';
import { DateField, EuroInput } from '../ui/fields';

interface Props {
  accounts: Account[];
  categories: Category[];
  initial?: Transaction;
  onSaved: (saved: { description: string; amountCents: number }) => void;
}

export default function AddTransactionForm({ accounts, categories, initial, onSaved }: Props) {
  const [accountId, setAccountId] = useState<number>(initial?.accountId ?? accounts[0]?.id ?? 0);
  const [date, setDate] = useState(initial?.date ?? todayIso());
  const [description, setDescription] = useState(initial?.description ?? '');
  const [amount, setAmount] = useState<number | null>(initial ? Math.abs(initial.amountCents) : null);
  const [isIncome, setIsIncome] = useState(initial ? initial.amountCents > 0 : false);
  const [categoryId, setCategoryId] = useState<number | null>(initial?.categoryId ?? null);
  // Once the user picks a category (or we're editing one), suggestions never override it.
  const userPicked = useRef(initial !== undefined);

  useEffect(() => {
    if (userPicked.current || !description.trim()) return;
    let live = true;
    const t = setTimeout(() => {
      api.suggestCategory(description)
        .then((r) => { if (live && !userPicked.current && r.categoryId !== null) setCategoryId(r.categoryId); })
        .catch(() => { /* a missing suggestion is fine */ });
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [description]);

  const cancel = useCloseGuard(useDirty({ accountId, date, description, amount, isIncome, categoryId }).dirty);

  const cents = !amount ? null : isIncome ? amount : -amount;
  const valid = description.trim() !== '' && cents !== null && accountId > 0;

  const save = useMutation({
    mutationFn: (body: Omit<TransactionInput, 'accountId'>) => (
      initial ? api.updateTransaction(initial.id, body) : api.createTransaction({ accountId, ...body })
    ),
    onSuccess: (_saved, body) => onSaved(body),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid) save.mutate({ date, description: description.trim(), amountCents: cents!, categoryId });
  };

  return (
    <form onSubmit={submit}>
      <Stack gap="sm">
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
          <Select
            label="Account"
            required
            allowDeselect={false}
            disabled={!!initial}
            data={accounts.map((a) => ({ value: String(a.id), label: a.name }))}
            value={accountId ? String(accountId) : null}
            onChange={(v) => { if (v) setAccountId(Number(v)); }}
          />
          <DateField label="Date" required value={date} onChange={setDate} />
        </SimpleGrid>
        <TextInput label="Description" required value={description} onChange={(e) => setDescription(e.currentTarget.value)} />
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
          <EuroInput label="Amount (€)" required cents={amount} onChange={setAmount} />
          <Select
            label="Category"
            searchable
            allowDeselect={false}
            data={[{ value: '', label: 'Uncategorized' }, ...categoryOptions(categories)]}
            value={categoryId === null ? '' : String(categoryId)}
            onChange={(v) => { userPicked.current = true; setCategoryId(v ? Number(v) : null); }}
          />
        </SimpleGrid>
        <Radio.Group label="Type" value={isIncome ? 'income' : 'expense'} onChange={(v) => setIsIncome(v === 'income')}>
          <Group mt={6}>
            <Radio value="expense" label="Expense" />
            <Radio value="income" label="Income" />
          </Group>
        </Radio.Group>
        <ErrorText error={save.error} save="Save transaction" />
        <Group justify="flex-end">
          <Button variant="default" onClick={cancel}>Cancel</Button>
          <Button type="submit" variant="gradient" disabled={!valid || save.isPending}>Save transaction</Button>
        </Group>
      </Stack>
    </form>
  );
}
