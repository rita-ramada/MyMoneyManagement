import type { SpendingSummary } from '@mmm/shared/src/types';
import { Button, Card, Group, Text, VisuallyHidden } from '@mantine/core';
import { Link } from 'react-router-dom';
import { formatEuros } from '../../format';
import { BigMoney } from '../../ui/BigMoney';
import { CardTitle } from '../../ui/CardTitle';
import { longMonth, monthName } from '../../ui/charts';
import { EmptyState } from '../../ui/EmptyState';
import { isComparable, listGroups, ringParts, shareLabel } from '../../ui/ring';
import { RingList, SpendingRing } from '../../ui/SpendingRing';
import { transactionsLink } from './transactionsLink';

interface Props { report: SpendingSummary; current: string; accountId: number | undefined }

/** The month's total as a ring, with every category under it. */
export function RingPanel({ report: r, current, accountId }: Props) {
  const parts = ringParts(r.byCategory);
  const { main, rest, restShare, other } = listGroups(r.byCategory, r.month < current);
  const showChange = isComparable(r, current);
  const soFar = r.month === current;
  return (
    <Card className="spending-ring glass">
      <Group justify="space-between" mb="md">
        <CardTitle flush>Where it went</CardTitle>
        <Text size="xs" c="dimmed">{longMonth(r.month)}</Text>
      </Group>
      {parts.length === 0 ? <EmptyState message={`No spending in ${longMonth(r.month)}.`} /> : (
        <>
          <VisuallyHidden>{`Spent in ${longMonth(r.month)}${soFar ? ' so far' : ''}: ${formatEuros(r.totalExpenseCents)}`}</VisuallyHidden>
          <SpendingRing parts={parts}>
            <Text size="sm" c="dimmed">{soFar ? 'Spent so far' : 'Spent'}</Text>
            <BigMoney cents={r.totalExpenseCents} size={36} />
          </SpendingRing>
          <div className="spending-list"><RingList parts={main} showChange={showChange} /></div>
        </>
      )}
      {rest.length > 0 && (
        <>
          <Text className="spending-group" size="sm" fw={500}>{`Everything else · ${shareLabel(restShare)}`}</Text>
          <RingList parts={rest} showChange={showChange} label="Everything else" firstRank={main.length} />
        </>
      )}
      {other.length > 0 && (
        <>
          <Text className="spending-group" size="sm" fw={500}>Without spending</Text>
          <RingList parts={other} showChange={showChange} label="Without spending" firstRank={null} />
        </>
      )}
      <Button component={Link} to={transactionsLink(r.month, accountId)} fullWidth size="md" px="xs" mt="md">{`See ${monthName(r.month)}'s transactions`}</Button>
    </Card>
  );
}
