import type { Account, Category, CategoryKind, Transaction } from '@mmm/shared/src/types';
import { Badge, Group, Table, Text } from '@mantine/core';
import { categoryColor } from '../../ui/categoryColor';
import { Money } from '../../ui/Money';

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

const rowDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

interface Props {
  rows: Transaction[];
  accounts: Account[];
  categories: Category[];
  editing: boolean;
  onRecategorize: (t: Transaction, categoryId: number | null) => void;
  onEdit: (t: Transaction) => void;
  onDelete: (t: Transaction) => void;
}

export function TransactionsTable({ rows, accounts, categories }: Props) {
  const accountName = (id: number) => accounts.find((a) => a.id === id)?.name ?? '';
  const categoryName = (id: number) => categories.find((c) => c.id === id)?.name ?? '';
  return (
    <Table.ScrollContainer minWidth={640}>
      <Table highlightOnHover verticalSpacing="sm">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Date</Table.Th>
            <Table.Th>Account</Table.Th>
            <Table.Th>Description</Table.Th>
            <Table.Th ta="right">Amount</Table.Th>
            <Table.Th>Category</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((t) => (
            <Table.Tr key={t.id}>
              <Table.Td c="dimmed" style={{ whiteSpace: 'nowrap' }}>{rowDate(t.date)}</Table.Td>
              <Table.Td>{accountName(t.accountId)}</Table.Td>
              <Table.Td>
                <Group gap={6} wrap="nowrap">
                  <Text size="sm">{t.description}</Text>
                  {t.origin === 'manual' && <Badge size="xs" variant="light" color="gray">manual</Badge>}
                </Group>
              </Table.Td>
              <Table.Td ta="right" style={{ whiteSpace: 'nowrap' }}><Money cents={t.amountCents} colorBySign size="sm" /></Table.Td>
              <Table.Td>
                {t.categoryId === null
                  ? <Text size="sm" c="dimmed">Uncategorized</Text>
                  : (
                    <Group gap={8} wrap="nowrap">
                      <span className="dot" style={{ background: categoryColor(t.categoryId) }} />
                      <Text size="sm">{categoryName(t.categoryId)}</Text>
                    </Group>
                  )}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
