import type { SpendingSummary } from '@mmm/shared/src/types';
import { Button, Card, Group, Skeleton, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { longMonth } from '../../ui/charts';
import { EmptyState } from '../../ui/EmptyState';
import { ringParts, shareLabel } from '../../ui/ring';
import { RingList, SpendingRing } from '../../ui/SpendingRing';

/** The month's biggest categories. Errors are told once, in SpentCard. */
export function RingCard({ report: r, current }: { report?: SpendingSummary; current: string }) {
  // Not compared: a month that isn't over, or one after a month without spending (all would be "new").
  const comparable = !!r && r.month < current && r.byCategory.some((c) => c.prevCents > 0);
  const parts = r ? ringParts(r.byCategory) : [];
  return (
    <Card className="home-ring glass">
      <Group justify="space-between" mb="md">
        <Text fz={17} fw={500}>Where it went</Text>
        {r && <Text size="xs" c="dimmed">{longMonth(r.month)}</Text>}
      </Group>
      {!r && <Skeleton height={320} radius="lg" />}
      {r && parts.length === 0 && <EmptyState message={`No spending in ${longMonth(r.month)}.`} />}
      {r && parts.length > 0 && (
        <>
          <SpendingRing parts={parts}>
            <Text size="sm" c="dimmed">Most went on</Text>
            <Text fz={26} fw={300} lh={1.2} lineClamp={2}>{parts[0].name}</Text>
            <Text size="sm" fw={500} c="var(--mm-accent-text)">{shareLabel(parts[0].share)} of spending</Text>
          </SpendingRing>
          <div style={{ marginTop: 16 }}><RingList parts={parts} showChange={comparable} /></div>
          <Button component={Link} to={`/spending?month=${r.month}`} fullWidth size="md" mt="md">See all spending</Button>
        </>
      )}
    </Card>
  );
}
