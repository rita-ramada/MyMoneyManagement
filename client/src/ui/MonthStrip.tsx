import { Anchor, UnstyledButton, VisuallyHidden } from '@mantine/core';
import { useState } from 'react';
import { shiftMonth } from '../format';
import { longMonth, shortMonthName } from './charts';

interface Props {
  count: number;
  /** This month: the strip ends here unless an older one is chosen. */
  current: string;
  /** Undefined while it isn't known. */
  value: string | undefined;
  onChange: (month: string) => void;
}

/** A few months side by side, one of them chosen. It only moves when the chosen month isn't in it. */
export function MonthStrip({ count, current, value, onChange }: Props) {
  const [last, setLast] = useState(current);
  const holds = (end: string) => value === undefined || (value > shiftMonth(end, -count) && value <= end);
  if (!holds(last)) setLast(holds(current) ? current : value!);
  const months = Array.from({ length: count }, (_, i) => shiftMonth(last, i + 1 - count));
  return (
    <>
      <div className="month-strip" role="group" aria-label="Month">
        {months.map((m) => (
          <UnstyledButton key={m} className="month-pick" aria-pressed={m === value} onClick={() => onChange(m)}>
            <VisuallyHidden>{longMonth(m)}</VisuallyHidden>
            <span className="month-pick-number" aria-hidden="true">{m.slice(5)}</span>
            <span aria-hidden="true">{shortMonthName(m)}</span>
          </UnstyledButton>
        ))}
      </div>
      {last !== current && (
        <Anchor component="button" type="button" size="xs" onClick={() => onChange(current)}>{`← Back to ${longMonth(current)}`}</Anchor>
      )}
    </>
  );
}
