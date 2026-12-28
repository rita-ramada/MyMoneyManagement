import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, test } from 'vitest';
import { renderWithProviders } from '../test-utils';
import { DateField, EuroInput, parseTypedDate } from './fields';

function Euro({ initial = null, allowNegative }: { initial?: number | null; allowNegative?: boolean }) {
  const [cents, setCents] = useState<number | null>(initial);
  return (
    <>
      <EuroInput label="Amount" cents={cents} onChange={setCents} allowNegative={allowNegative} />
      <output>{String(cents)}</output>
      <button type="button" onClick={() => setCents(null)}>Reset</button>
    </>
  );
}
const input = () => screen.getByRole('textbox', { name: 'Amount' });
const cents = () => screen.getByRole('status').textContent;

describe('EuroInput', () => {
  test.each([['12,30', '1230'], ['12.30', '1230'], ['12,3', '1230'], ['12,', '1200'], ['0,07', '7'], ['1234,56', '123456'], ['-5', '500']])('typing %s is %s cents', async (text, expected) => {
    renderWithProviders(<Euro />);
    await userEvent.type(input(), text);
    expect(cents()).toBe(expected);
  });

  test.each([['12.30', '1230'], ['1.234,50 €', '123450'], ['1 234,50', '123450'], ['-7,10', '710'], ['hello', 'null']])('pasting %s is %s cents', async (text, expected) => {
    renderWithProviders(<Euro />);
    await userEvent.click(input());
    await userEvent.paste(text);
    expect(cents()).toBe(expected);
  });

  test('negative amounts where allowed', async () => {
    renderWithProviders(<Euro allowNegative />);
    await userEvent.type(input(), '-5,50');
    expect(cents()).toBe('-550');
  });

  test('shows a stored amount with a comma, and empties when the value is reset', async () => {
    renderWithProviders(<Euro initial={100050} />);
    expect(input()).toHaveValue('1000,50');
    await userEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(input()).toHaveValue('');
  });
});

describe('DateField', () => {
  test.each([
    ['3/4/2026', '2026-04-03'], ['03/04/2026', '2026-04-03'], ['03-04-2026', '2026-04-03'],
    ['2026-04-03', '2026-04-03'], ['3 Apr 2026', '2026-04-03'], ['31/2/2026', null], ['13', null],
  ])('%s is read as %s', (text, iso) => expect(parseTypedDate(text)).toBe(iso));

  test('shows the date in English and ignores what it cannot read', async () => {
    function Field() {
      const [date, setDate] = useState('2026-02-05');
      return <><DateField label="Date" value={date} onChange={setDate} /><output>{date}</output></>;
    }
    renderWithProviders(<Field />);
    const field = screen.getByRole('textbox', { name: 'Date' });
    expect(field).toHaveValue('5 Feb 2026');
    await userEvent.clear(field);
    await userEvent.type(field, 'nonsense');
    await userEvent.tab();
    expect(cents()).toBe('2026-02-05');
    expect(field).toHaveValue('5 Feb 2026');
  });
});
