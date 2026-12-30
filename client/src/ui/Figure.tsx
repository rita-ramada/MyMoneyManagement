import { Box, Text } from '@mantine/core';
import { Money } from './Money';

interface Props {
  label: string;
  cents: number;
  /** Negative in red, positive in blue. */
  colorBySign?: boolean;
  testId?: string;
}

/** A small figure inside a card: label on top, amount below. */
export function Figure({ label, cents, colorBySign, testId }: Props) {
  return (
    <Box data-testid={testId}>
      <Text size="xs" c="dimmed">{label}</Text>
      <Money cents={cents} colorBySign={colorBySign} size="lg" />
    </Box>
  );
}
