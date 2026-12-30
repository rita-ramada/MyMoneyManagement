import { UnstyledButton, VisuallyHidden } from '@mantine/core';
import { longMonth } from './charts';

const shortName = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'short' });

interface Props { months: string[]; value: string; onChange: (month: string) => void }

/** A few months side by side, one of them chosen. */
export function MonthStrip({ months, value, onChange }: Props) {
  return (
    <div className="month-strip" role="group" aria-label="Month">
      {months.map((m) => (
        <UnstyledButton key={m} className="month-pick" aria-pressed={m === value} onClick={() => onChange(m)}>
          <VisuallyHidden>{longMonth(m)}</VisuallyHidden>
          <span className="month-pick-number" aria-hidden="true">{m.slice(5)}</span>
          <span aria-hidden="true">{shortName(m)}</span>
        </UnstyledButton>
      ))}
    </div>
  );
}
