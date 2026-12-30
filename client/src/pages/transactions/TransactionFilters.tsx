import type { Account, Category } from '@mmm/shared/src/types';
import { Select, TextInput } from '@mantine/core';
import { MonthPickerInput } from '@mantine/dates';
import { useDebouncedCallback } from '@mantine/hooks';
import { IconBuildingBank, IconCalendar, IconSearch, IconTag } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import type { TransactionFilter } from '../../api';
import { categoryOptions } from '../../ui/categoryOptions';
import { longMonth } from '../../ui/charts';
import { FilterBar } from '../../ui/FilterBar';

/** How long Search waits after the last keystroke before searching. */
export const SEARCH_DEBOUNCE_MS = 300;

export type FilterKey = 'accountId' | 'categoryId' | 'month' | 'q';

interface Props {
  filter: TransactionFilter;
  accounts: Account[];
  categories: Category[];
  /** An empty string clears the key. */
  onChange: (key: FilterKey, value: string) => void;
}

export function TransactionFilters({ filter, accounts, categories, onChange }: Props) {
  // Search is typed into local state and only written to the URL (which triggers the
  // server request) once typing pauses, so "shop" is one search, not four.
  const [search, setSearch] = useState(filter.q ?? '');
  const commitSearch = useDebouncedCallback((v: string) => onChange('q', v), SEARCH_DEBOUNCE_MS);
  useEffect(() => { setSearch(filter.q ?? ''); }, [filter.q]);
  return (
    <FilterBar wide>
      <Select
        aria-label="Account"
        leftSection={<IconBuildingBank size={16} />}
        placeholder="All accounts"
        clearable
        w={180}
        data={accounts.map((a) => ({ value: String(a.id), label: a.name }))}
        value={filter.accountId === undefined ? null : String(filter.accountId)}
        onChange={(v) => onChange('accountId', v ?? '')}
      />
      <Select
        aria-label="Category"
        leftSection={<IconTag size={16} />}
        placeholder="All categories"
        clearable
        w={210}
        data={[{ value: 'none', label: 'Uncategorized' }, ...categoryOptions(categories)]}
        value={filter.categoryId === undefined ? null : String(filter.categoryId)}
        onChange={(v) => onChange('categoryId', v ?? '')}
      />
      <MonthPickerInput
        aria-label={`Month: ${filter.month ? longMonth(filter.month) : 'Any month'}`}
        leftSection={<IconCalendar size={16} />}
        placeholder="Any month"
        clearable
        w={180}
        valueFormat="MMMM YYYY"
        value={filter.month ? `${filter.month}-01` : null}
        onChange={(v) => onChange('month', v ? String(v).slice(0, 7) : '')}
      />
      <TextInput
        aria-label="Search"
        placeholder="Search descriptions"
        leftSection={<IconSearch size={16} />}
        style={{ flex: '1 1 280px' }}
        value={search}
        onChange={(e) => { const v = e.currentTarget.value; setSearch(v); commitSearch(v); }}
      />
    </FilterBar>
  );
}
