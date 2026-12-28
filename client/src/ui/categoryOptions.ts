import type { Category, CategoryKind } from '@mmm/shared/src/types';

const GROUPS: { kind: CategoryKind; label: string }[] = [
  { kind: 'expense', label: 'Expenses' },
  { kind: 'income', label: 'Income' },
  { kind: 'transfer', label: 'Transfers' },
];

/** Categories as Mantine grouped select data (values are category ids as strings). */
export function categoryOptions(categories: Category[]) {
  return GROUPS
    .map((g) => ({
      group: g.label,
      items: categories.filter((c) => c.kind === g.kind).map((c) => ({ value: String(c.id), label: c.name })),
    }))
    .filter((g) => g.items.length > 0);
}
