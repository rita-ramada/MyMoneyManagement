import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { renderWithProviders } from '../test-utils';
import { MonthStrip } from './MonthStrip';

test('one button per month with its full name, the chosen one pressed', async () => {
  const onChange = vi.fn();
  renderWithProviders(<MonthStrip months={['2026-12', '2027-01']} value="2027-01" onChange={onChange} />);
  const [dec, jan] = within(screen.getByRole('group', { name: 'Month' })).getAllByRole('button');
  expect(dec).toHaveAccessibleName('December 2026');
  expect(dec).toHaveTextContent('December 202612Dec');
  expect(dec).toHaveAttribute('aria-pressed', 'false');
  expect(jan).toHaveAttribute('aria-pressed', 'true');
  await userEvent.click(dec);
  expect(onChange).toHaveBeenCalledWith('2026-12');
});
