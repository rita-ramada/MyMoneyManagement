import { Group, Pagination, Select, Text } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { PHONE_QUERY } from '../../ui/breakpoints';

export const PAGE_SIZES = [10, 25, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZES)[number];
export const DEFAULT_PAGE_SIZE: PageSize = 50;

/** Paging from the URL (`page`, `size`). Anything invalid falls back to page 1 of 50. */
export function pagingFromParams(p: URLSearchParams): { page: number; pageSize: PageSize } {
  const page = Number(p.get('page'));
  const size = Number(p.get('size'));
  return {
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    pageSize: (PAGE_SIZES as readonly number[]).includes(size) ? (size as PageSize) : DEFAULT_PAGE_SIZE,
  };
}

const CONTROL_LABEL = { first: 'First page', previous: 'Previous page', next: 'Next page', last: 'Last page' };

/** 1234 → "1 234". */
const grouped = (n: number) => n.toLocaleString('en-GB').replace(/,/g, ' ');

export function TransactionsPager(props: {
  page: number; pageSize: PageSize; total: number;
  onPage: (page: number) => void; onPageSize: (size: PageSize) => void;
}) {
  const { page, pageSize, total } = props;
  const isPhone = useMediaQuery(PHONE_QUERY, false, { getInitialValueInEffect: false });
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  return (
    <Group justify="space-between" gap="sm" px="var(--mm-card-padding)" py="md" wrap="wrap">
      <Text size="sm" c="dimmed">Showing {grouped(first)}–{grouped(last)} of {grouped(total)}</Text>
      <Pagination
        size="sm"
        siblings={isPhone ? 0 : 1}
        value={page}
        total={Math.ceil(total / pageSize)}
        onChange={props.onPage}
        getControlProps={(control) => ({ 'aria-label': CONTROL_LABEL[control] })}
      />
      <Group gap={6} wrap="nowrap">
        <Text size="sm" c="dimmed" component="label" htmlFor="tx-page-size">Rows</Text>
        <Select
          id="tx-page-size"
          size="xs"
          w={80}
          data={PAGE_SIZES.map(String)}
          value={String(pageSize)}
          allowDeselect={false}
          onChange={(v) => v && props.onPageSize(Number(v) as PageSize)}
        />
      </Group>
    </Group>
  );
}
