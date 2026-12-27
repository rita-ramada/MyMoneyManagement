import { Card, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { Money } from './Money';

interface Props {
  label: string;
  cents?: number;
  /** Negative in red, positive in green. */
  colorBySign?: boolean;
  testId?: string;
  /** Shown instead of (or, with `cents`, under) the amount. */
  children?: ReactNode;
}

/** A small KPI figure: label on top, amount below. */
export function StatCard({ label, cents, colorBySign, testId, children }: Props) {
  return (
    <Card padding="sm" data-testid={testId}>
      <Text size="xs" c="dimmed">{label}</Text>
      {cents !== undefined && <Money cents={cents} colorBySign={colorBySign} fw={700} size="1.35rem" />}
      {children}
    </Card>
  );
}
