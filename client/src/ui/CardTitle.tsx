import { Title } from '@mantine/core';
import type { ReactNode } from 'react';

/** Heading of a card. `flush` when a row around it already sets the spacing. */
export function CardTitle({ children, flush = false }: { children: ReactNode; flush?: boolean }) {
  return <Title order={2} fz={17} fw={500} mb={flush ? 0 : 'sm'}>{children}</Title>;
}
