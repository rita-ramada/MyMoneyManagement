import type { Account, Category, Transaction } from '@mmm/shared/src/types';
import { ActionIcon, Badge, Group, Select, Table, Text, VisuallyHidden } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconPencil, IconTrash, IconWand } from '@tabler/icons-react';
import { PHONE_QUERY } from '../../ui/breakpoints';
import { CategoryIcon } from '../../ui/CategoryIcon';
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

function CategoryLabel({ t, categories, iconSize }: { t: Transaction; categories: Category[]; iconSize?: number }) {
  const none = t.categoryId === null;
  return (
    <Group gap={8} wrap="nowrap">
      <CategoryIcon categoryId={t.categoryId} size={iconSize} />
      <Text size="sm" c={none ? 'dimmed' : undefined}>{none ? 'Uncategorized' : categories.find((c) => c.id === t.categoryId)?.name ?? ''}</Text>
    </Group>
  );
}

function CategoryPicker({ t, categories, onRecategorize, fill }: Pick<Props, 'categories' | 'onRecategorize'> & { t: Transaction; fill?: boolean }) {
  return (
    <Select
      aria-label={`Category for ${t.description}`}
      size="xs"
      w={fill ? undefined : 180}
      style={fill ? { flex: 1 } : undefined}
      data={[{ value: '', label: 'Uncategorized' }, ...categoryOptions(categories)]}
      allowDeselect={false}
      value={t.categoryId === null ? '' : String(t.categoryId)}
      onChange={(v) => onRecategorize(t, v ? Number(v) : null)}
    />
  );
}

function RowActions({ t, onEdit, onCreateRule, onDelete }: Pick<Props, 'onEdit' | 'onCreateRule' | 'onDelete'> & { t: Transaction }) {
  return (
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
  );
}

const ManualBadge = () => <Badge size="sm" fz={11} variant="light" color="gray" style={{ flex: 'none' }}>manual</Badge>;

/** Two lines per row, so the amount and the category are visible without scrolling sideways. */
function PhoneList({ rows, accounts, categories, editing, ...on }: Props) {
  const accountName = (id: number) => accounts.find((a) => a.id === id)?.name;
  return (
    <ul className="tx-list" aria-label="Transactions">
      {rows.map((t) => (
        <li key={t.id}>
          <Group justify="space-between" wrap="nowrap" gap="sm">
            <Text size="sm" fw={600} truncate>{t.description}</Text>
            <span style={{ flex: 'none' }}><Money cents={t.amountCents} colorBySign size="sm" fw={600} /></span>
          </Group>
          <Group justify="space-between" wrap="nowrap" gap="sm" mt={2}>
            <Group gap={6} wrap="nowrap" style={{ minWidth: 0 }}>
              <Text size="xs" c="dimmed" truncate>
                {[rowDate(t.date), accounts.length > 1 && accountName(t.accountId)].filter(Boolean).join(' · ')}
              </Text>
              {t.origin === 'manual' && <ManualBadge />}
            </Group>
            {!editing && <div style={{ flex: 'none' }}><CategoryLabel t={t} categories={categories} iconSize={22} /></div>}
          </Group>
          {editing && (
            <Group wrap="nowrap" gap="xs" mt={6}>
              <CategoryPicker t={t} categories={categories} onRecategorize={on.onRecategorize} fill />
              <RowActions t={t} {...on} />
            </Group>
          )}
        </li>
      ))}
    </ul>
  );
}

function DesktopTable({ rows, accounts, categories, editing, ...on }: Props) {
  const accountName = (id: number) => accounts.find((a) => a.id === id)?.name ?? '';
  return (
    <Table.ScrollContainer minWidth={640}>
      <Table className="edge-table" highlightOnHover verticalSpacing="sm">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Date</Table.Th>
            <Table.Th>Account</Table.Th>
            <Table.Th>Description</Table.Th>
            <Table.Th ta="right">Amount</Table.Th>
            <Table.Th>Category</Table.Th>
            {editing && <Table.Th><VisuallyHidden>Actions</VisuallyHidden></Table.Th>}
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
                  {t.origin === 'manual' && <ManualBadge />}
                </Group>
              </Table.Td>
              <Table.Td ta="right" style={{ whiteSpace: 'nowrap' }}><Money cents={t.amountCents} colorBySign size="sm" /></Table.Td>
              <Table.Td>
                {editing
                  ? <CategoryPicker t={t} categories={categories} onRecategorize={on.onRecategorize} />
                  : <CategoryLabel t={t} categories={categories} />}
              </Table.Td>
              {editing && <Table.Td><RowActions t={t} {...on} /></Table.Td>}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

export function TransactionsTable(props: Props) {
  const isPhone = useMediaQuery(PHONE_QUERY, false, { getInitialValueInEffect: false });
  return isPhone ? <PhoneList {...props} /> : <DesktopTable {...props} />;
}
