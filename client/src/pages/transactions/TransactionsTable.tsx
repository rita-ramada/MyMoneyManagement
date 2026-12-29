import type { Account, Category, Transaction } from '@mmm/shared/src/types';
import { ActionIcon, Badge, Group, Select, Table, Text } from '@mantine/core';
import { IconPencil, IconTrash, IconWand } from '@tabler/icons-react';
import { categoryColor } from '../../ui/categoryColor';
import { categoryOptions } from '../../ui/categoryOptions';
import { Money } from '../../ui/Money';

const rowDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

interface Props {
  rows: Transaction[];
  accounts: Account[];
  categories: Category[];
  editing: boolean;
  onRecategorize: (t: Transaction, categoryId: number | null) => void;
  onEdit: (t: Transaction) => void;
  onCreateRule: (t: Transaction) => void;
  onDelete: (t: Transaction) => void;
}

export function TransactionsTable({ rows, accounts, categories, editing, onRecategorize, onEdit, onCreateRule, onDelete }: Props) {
  const options = [{ value: '', label: 'Uncategorized' }, ...categoryOptions(categories)];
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
            {editing && <Table.Th aria-label="Actions" />}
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
                {editing ? (
                  <Select
                    aria-label={`Category for ${t.description}`}
                    size="xs"
                    w={180}
                    data={options}
                    allowDeselect={false}
                    value={t.categoryId === null ? '' : String(t.categoryId)}
                    onChange={(v) => onRecategorize(t, v ? Number(v) : null)}
                  />
                ) : t.categoryId === null
                  ? <Text size="sm" c="dimmed">Uncategorized</Text>
                  : (
                    <Group gap={8} wrap="nowrap">
                      <span className="dot" style={{ background: categoryColor(t.categoryId) }} />
                      <Text size="sm">{categoryName(t.categoryId)}</Text>
                    </Group>
                  )}
              </Table.Td>
              {editing && (
                <Table.Td>
                  <Group gap={4} wrap="nowrap" justify="flex-end">
                    <ActionIcon variant="subtle" color="gray" aria-label={`Edit ${t.description}`} onClick={() => onEdit(t)}>
                      <IconPencil size={16} />
                    </ActionIcon>
                    <ActionIcon variant="subtle" color="gray" title="Create rule from this" aria-label={`Create rule from ${t.description}`} onClick={() => onCreateRule(t)}>
                      <IconWand size={16} />
                    </ActionIcon>
                    <ActionIcon variant="subtle" color="red" aria-label={`Delete ${t.description}`} onClick={() => onDelete(t)}>
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Group>
                </Table.Td>
              )}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
