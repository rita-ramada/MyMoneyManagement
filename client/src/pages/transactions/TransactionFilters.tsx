import type { Account, Category } from '@mmm/shared/src/types';
import { Card, Group, Select, TextInput } from '@mantine/core';
import { MonthPickerInput } from '@mantine/dates';
import { IconSearch } from '@tabler/icons-react';
import type { TransactionFilter } from '../../api';
import { categoryOptions } from './TransactionsTable';

export type FilterKey = 'accountId' | 'categoryId' | 'month' | 'q';

interface Props {
  filter: TransactionFilter;
  accounts: Account[];
  categories: Category[];
  /** An empty string clears the key. */
  onChange: (key: FilterKey, value: string) => void;
}

export function TransactionFilters({ filter, accounts, categories, onChange }: Props) {
  return (
    <Card mb="md">
      <Group gap="sm" align="end">
        <Select
          label="Account"
          placeholder="All accounts"
          clearable
          w={180}
          data={accounts.map((a) => ({ value: String(a.id), label: a.name }))}
          value={filter.accountId === undefined ? null : String(filter.accountId)}
          onChange={(v) => onChange('accountId', v ?? '')}
        />
        <Select
          label="Category"
          placeholder="All categories"
          clearable
          w={200}
          data={[{ value: 'none', label: 'Uncategorized' }, ...categoryOptions(categories)]}
          value={filter.categoryId === undefined ? null : String(filter.categoryId)}
          onChange={(v) => onChange('categoryId', v ?? '')}
        />
        <MonthPickerInput
          label="Month"
          placeholder="Any month"
          clearable
          w={180}
          valueFormat="MMMM YYYY"
          value={filter.month ? `${filter.month}-01` : null}
          onChange={(v) => onChange('month', v ? String(v).slice(0, 7) : '')}
        />
        <TextInput
          label="Search"
          placeholder="Description…"
          leftSection={<IconSearch size={16} />}
          style={{ flex: 1, minWidth: 180 }}
          value={filter.q ?? ''}
          onChange={(e) => onChange('q', e.currentTarget.value)}
        />
      </Group>
    </Card>
  );
}
