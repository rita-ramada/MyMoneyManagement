import { Text } from '@mantine/core';
import { Money } from './Money';

export const shortMonth = (m: string) =>
  new Date(`${m}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
export const longMonth = (m: string) =>
  new Date(`${m}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
export const euroTick = (cents: number) => `${Math.round(cents / 100)} €`;
export const tooltipStyle = {
  background: 'var(--mm-card)', border: '1px solid var(--mm-border)', borderRadius: 10, color: 'var(--mm-text)',
};
/** Recharts paints tooltip and legend text in the series color, which is unreadable for the pale ones. */
export const tooltipItem = { color: 'var(--mm-text)' };
export const legendText = (value: string) => <span style={{ color: 'var(--mm-text)' }}>{value}</span>;

export interface MonthBar { label: string; cents: number; color: string; colorBySign?: boolean }

/** Stands in for a time chart that has a single month: real figures as bars, not lone dots. */
export function SingleMonthBars({ month, bars }: { month: string; bars: MonthBar[] }) {
  const max = Math.max(1, ...bars.map((b) => Math.abs(b.cents)));
  return (
    <div data-testid="single-month">
      <Text size="sm" fw={600} mb="xs">{longMonth(month)}</Text>
      <div className="month-bars">
        {bars.map((b) => (
          <div className="month-bar" key={b.label}>
            <Text span size="sm">{b.label}</Text>
            <span className="bar-track" aria-hidden="true">
              <span className="bar-fill" style={{ width: `${(Math.abs(b.cents) / max) * 100}%`, background: b.color }} />
            </span>
            <span className="num bar-amount"><Money cents={b.cents} colorBySign={b.colorBySign} size="sm" fw={600} /></span>
          </div>
        ))}
      </div>
      <Text size="sm" c="dimmed" mt="sm">The trend appears once there's a second month.</Text>
    </div>
  );
}
