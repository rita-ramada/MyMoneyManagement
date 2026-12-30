import type { Account, SpendingSummary } from '@mmm/shared/src/types';
import { Anchor, Card, Select } from '@mantine/core';
import { MonthPickerInput } from '@mantine/dates';
import { IconBuildingBank, IconCalendar } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { longMonth } from '../../ui/charts';
import { Figure } from '../../ui/Figure';
import { MonthStrip } from '../../ui/MonthStrip';
import { transactionsLink } from './transactionsLink';

interface Props {
  /** The month chosen; while it loads, `report` is still the one before. Undefined until the latest one is known. */
  month: string | undefined;
  current: string;
  accountId: number | undefined;
  accounts: Account[];
  report?: SpendingSummary;
  onMonth: (month: string) => void;
  onAccount: (id: string | null) => void;
}

/** Which month and account, and what came in and went elsewhere. */
export function TopCard({ month, current, accountId, accounts, report: r, onMonth, onAccount }: Props) {
  return (
    <Card>
      <div className="spending-top">
        <div className="spending-months"><MonthStrip count={5} current={current} value={month} onChange={onMonth} /></div>
        <div className="spending-pickers">
          <MonthPickerInput
            aria-label={`Month: ${month ? longMonth(month) : 'Latest month'}`}
            leftSection={<IconCalendar size={16} />}
            placeholder="Latest month"
            valueFormat="MMMM YYYY"
            value={month ? `${month}-01` : null}
            onChange={(v) => { if (v) onMonth(String(v).slice(0, 7)); }}
          />
          <Select
            aria-label="Account"
            leftSection={<IconBuildingBank size={16} />}
            placeholder="All accounts"
            clearable
            data={accounts.map((a) => ({ value: String(a.id), label: a.name }))}
            value={accountId === undefined ? null : String(accountId)}
            onChange={onAccount}
          />
        </div>
      </div>
      {r && (
        // Hidden, keeping its place, while it still holds another month than the one chosen above.
        <div className="spending-figures" style={{ visibility: r.month === month ? undefined : 'hidden' }}>
          <Figure testId="figure-income" label="Income" cents={r.totalIncomeCents} />
          <Figure testId="figure-net" label="Net (saved)" cents={r.totalIncomeCents - r.totalExpenseCents} colorBySign />
          <Figure testId="figure-invested" label="Invested" cents={r.investedCents} />
          {r.uncategorizedCount > 0 && (
            <Anchor component={Link} to={transactionsLink(r.month, accountId, true)} size="sm" fw={500}>{r.uncategorizedCount} uncategorized</Anchor>
          )}
        </div>
      )}
    </Card>
  );
}
