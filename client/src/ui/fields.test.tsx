import { Modal } from '@mantine/core';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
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
  const cases = [
    ['12,30', '1230'], ['12.30', '1230'], ['12,', '1200'], ['0,07', '7'], ['1.234,50', '123450'], ['1,234.50', '123450'],
    ['1.234', '123400'], ['0.500', 'null'], ['12,345', 'null'], ['-5', 'null'], ['hello', 'null'],
  ];
  test.each(cases)('typing %s is %s cents', async (text, expected) => {
    renderWithProviders(<Euro />);
    await userEvent.type(input(), text);
    expect(cents()).toBe(expected);
  });
  test.each(cases)('pasting %s over an amount is %s cents', async (text, expected) => {
    renderWithProviders(<Euro initial={999} />);
    await userEvent.tripleClick(input());
    await userEvent.paste(text);
    expect(cents()).toBe(expected);
  });

  test('negative amounts where allowed; arrow keys change nothing', async () => {
    renderWithProviders(<Euro allowNegative />);
    await userEvent.type(input(), '-5,50{ArrowUp}{ArrowDown}{ArrowDown}');
    expect(cents()).toBe('-550');
  });

  test('on leaving, shows how the amount was read, or what is wrong', async () => {
    renderWithProviders(<Euro />);
    await userEvent.type(input(), '1.234');
    await userEvent.tab();
    expect(input()).toHaveValue('1234,00');
    await userEvent.clear(input());
    await userEvent.type(input(), '1,2,3');
    await userEvent.tab();
    expect(input()).toHaveValue('1,2,3');
    expect(screen.getByText(/Use an amount like 12,30/)).toBeInTheDocument();
    expect(input()).toBeInvalid();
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
    ['2026-04-03', '2026-04-03'], ['3 Apr 2026', '2026-04-03'], ['3/4/26', '2026-04-03'], ['31/2/2026', null], ['13', null],
  ])('%s is read as %s', (text, iso) => expect(parseTypedDate(text)).toBe(iso));

  const onSubmit = vi.fn();
  const onClose = vi.fn();
  function Form() {
    const [date, setDate] = useState('2026-02-05');
    return (
      <Modal opened onClose={onClose}>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(date); }}>
          <DateField label="Date" value={date} onChange={setDate} />
          <button type="submit">Save</button>
        </form>
      </Modal>
    );
  }
  const field = () => screen.getByRole('textbox', { name: 'Date' });
  beforeEach(() => { onSubmit.mockReset(); onClose.mockReset(); renderWithProviders(<Form />); });

  test('shows the date in English and saves a typed one', async () => {
    expect(field()).toHaveValue('5 Feb 2026');
    await userEvent.clear(field());
    await userEvent.type(field(), '3/4/26');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith('2026-04-03');
  });

  test.each(['3 April', '31/11/2026', ''])('"%s" is never saved as the old date', async (text) => {
    await userEvent.clear(field());
    if (text) await userEvent.type(field(), text);
    await userEvent.keyboard('{Enter}');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(field()).toHaveValue(text);
    expect(screen.getByText(/Use a date like/)).toBeInTheDocument();
  });

  test('picking a day clears the problem', async () => {
    await userEvent.clear(field());
    await userEvent.type(field(), 'nonsense');
    await userEvent.click(screen.getByRole('button', { name: '10 February 2026' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith('2026-02-10');
  });

  test('Escape closes the calendar first, then the dialog', async () => {
    await userEvent.click(field());
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});
