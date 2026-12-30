import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';
import { renderWithProviders } from '../test-utils';
import { MonthStrip } from './MonthStrip';

const buttons = () => within(screen.getByRole('group', { name: 'Month' })).getAllByRole('button');

function Strip({ start }: { start: string }) {
  const [month, setMonth] = useState(start);
  return <MonthStrip count={5} current="2026-12" value={month} onChange={setMonth} />;
}

test('one button per month with its full name, the chosen one pressed', async () => {
  const onChange = vi.fn();
  renderWithProviders(<MonthStrip count={2} current="2027-01" value="2027-01" onChange={onChange} />);
  const [dec, jan] = buttons();
  expect(dec).toHaveAccessibleName('December 2026');
  expect(dec).toHaveTextContent('December 202612Dec');
  expect(dec).toHaveAttribute('aria-pressed', 'false');
  expect(jan).toHaveAttribute('aria-pressed', 'true');
  await userEvent.click(dec);
  expect(onChange).toHaveBeenCalledWith('2026-12');
});

test('choosing one of the months moves nothing', async () => {
  renderWithProviders(<Strip start="2026-12" />);
  expect(buttons()[0]).toHaveAccessibleName('August 2026');
  await userEvent.click(buttons()[0]);
  expect(buttons()[0]).toHaveAttribute('aria-pressed', 'true');
  expect(buttons()[4]).toHaveAccessibleName('December 2026');
  expect(screen.queryByText(/Back to/)).not.toBeInTheDocument();
});

test('an older month ends the strip, with a way back', async () => {
  renderWithProviders(<Strip start="2026-03" />);
  expect(buttons()[4]).toHaveAccessibleName('March 2026');
  await userEvent.click(screen.getByRole('button', { name: '← Back to December 2026' }));
  expect(buttons()[4]).toHaveAccessibleName('December 2026');
  expect(buttons()[4]).toHaveAttribute('aria-pressed', 'true');
});

test('nothing is pressed while the month is not known', () => {
  renderWithProviders(<MonthStrip count={5} current="2026-12" value={undefined} onChange={() => {}} />);
  expect(buttons().map((b) => b.getAttribute('aria-pressed'))).toEqual(Array(5).fill('false'));
});
