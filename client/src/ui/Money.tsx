import { Text, type MantineSize } from '@mantine/core';
import { formatEuros } from '../format';

interface Props {
  cents: number;
  /** Negative in red, positive in green with a leading "+". */
  colorBySign?: boolean;
  fw?: number;
  size?: MantineSize | string;
}

export function Money({ cents, colorBySign = false, fw, size }: Props) {
  const text = formatEuros(cents);
  let color: string | undefined;
  let shown = text;
  if (colorBySign && cents > 0) { color = 'var(--mm-pos)'; shown = `+${text}`; }
  if (colorBySign && cents < 0) color = 'var(--mm-neg)';
  return (
    <Text span className="num" fw={fw} size={size} style={color ? { color } : undefined}>
      {shown}
    </Text>
  );
}
