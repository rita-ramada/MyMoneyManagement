import { TextInput, type TextInputProps } from '@mantine/core';
import { DateInput, type DateInputProps } from '@mantine/dates';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { useEffect, useRef, useState } from 'react';
import { parseNumber } from '../format';

dayjs.extend(customParseFormat);

type Shared<T> = Omit<T, 'value' | 'onChange' | 'defaultValue'>;

/**
 * Marks the input invalid for the browser, so its form can't be submitted while it holds text
 * we can't read. Otherwise the last readable value would be saved instead.
 */
function useBlockSubmit(message: string | null) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.setCustomValidity(message ?? ''); }, [message]);
  return ref;
}

interface DecimalProps extends Shared<TextInputProps> {
  value: number | null;
  onChange: (value: number | null) => void;
  parse: (text: string) => number | null;
  format: (value: number) => string;
  hint: string;
  allowNegative?: boolean;
}

/**
 * A text field rather than Mantine's NumberInput, which drops characters it doesn't expect:
 * "1.234,50" would silently become 1,23.
 */
function DecimalInput({ value, onChange, parse, format, hint, allowNegative = false, error, ...props }: DecimalProps) {
  // The text as typed, kept while it still means `value`; otherwise the parent changed the value.
  const [typed, setTyped] = useState('');
  const [left, setLeft] = useState(false);
  const read = (text: string) => {
    const n = parse(text);
    return n !== null && n < 0 && !allowNegative ? null : n;
  };
  const shown = read(typed) === value ? typed : value === null ? '' : format(value);
  const problem = shown.trim() !== '' && read(shown) === null ? hint : null;
  const ref = useBlockSubmit(problem);
  return (
    <TextInput
      inputMode="decimal"
      autoComplete="off"
      {...props}
      ref={ref}
      error={error || (left && problem)}
      value={shown}
      onChange={(e) => { setTyped(e.currentTarget.value); setLeft(false); onChange(read(e.currentTarget.value)); }}
      // Shows how the text was understood: 1.234 becomes 1234,00.
      onBlur={() => { setLeft(true); if (value !== null) setTyped(format(value)); }}
    />
  );
}

interface EuroProps extends Shared<TextInputProps> {
  cents: number | null;
  onChange: (cents: number | null) => void;
  allowNegative?: boolean;
}

/** An amount in euros, kept in cents. Null while empty or unreadable. */
export function EuroInput({ cents, onChange, allowNegative, ...props }: EuroProps) {
  return (
    <DecimalInput
      {...props}
      allowNegative={allowNegative}
      parse={(text) => parseNumber(text, { decimals: 2, grouping: true })}
      format={(v) => v.toFixed(2).replace('.', ',')}
      hint={allowNegative ? 'Use an amount like 12,30' : 'Use an amount like 12,30, without a minus sign'}
      value={cents === null ? null : cents / 100}
      onChange={(v) => onChange(v === null ? null : Math.round(v * 100))}
    />
  );
}

interface PercentProps extends Shared<TextInputProps> { value: number | null; onChange: (value: number | null) => void }

/** A percentage as typed: 2,5 is 2.5. */
export function PercentInput({ value, ...props }: PercentProps) {
  return (
    <DecimalInput
      {...props}
      allowNegative
      parse={(text) => parseNumber(text, { decimals: 3, grouping: false })}
      format={(v) => String(v).replace('.', ',')}
      hint="Use a number like 2,5"
      // 0.07 * 100 is 7.000000000000001
      value={value === null ? null : Math.round(value * 1000) / 1000}
    />
  );
}

const TYPED_DATES = [
  'D MMM YYYY', 'D MMMM YYYY', 'D/M/YYYY', 'D-M-YYYY', 'D.M.YYYY', 'D/M/YY', 'D-M-YY', 'D.M.YY', 'YYYY-M-D',
];

/** Reads typed dates day first; Mantine's default takes 3/4/2026 for March 4. */
export function parseTypedDate(input: string): string | null {
  // Strict parsing refuses the leading zeros in 03/04/2026.
  const text = input.trim().replace(/\b0(?=\d\b)/g, '');
  for (const format of TYPED_DATES) {
    const d = dayjs(text, format, true);
    if (d.isValid()) return d.format('YYYY-MM-DD');
  }
  return null;
}

/** A date (YYYY-MM-DD), shown and picked in English. */
export function DateField({ value, onChange, ...props }: Shared<DateInputProps> & { value: string; onChange: (iso: string) => void }) {
  const [unreadable, setUnreadable] = useState(false);
  const [left, setLeft] = useState(false);
  const [open, setOpen] = useState(false);
  const problem = unreadable ? 'Use a date like 3 Apr 2026 or 3/4/2026' : null;
  const ref = useBlockSubmit(problem);
  return (
    <DateInput
      valueFormat="D MMM YYYY"
      dateParser={parseTypedDate}
      {...props}
      ref={ref}
      error={left && problem}
      // Unreadable text stays, so it is clear what has to be corrected.
      fixOnBlur={!unreadable}
      onInput={(e) => { setUnreadable(parseTypedDate(e.currentTarget.value) === null); setLeft(false); }}
      onBlur={() => setLeft(true)}
      value={value}
      onChange={(v) => { if (v) { setUnreadable(false); onChange(v); } }}
      // Escape closes the calendar first, not the dialog around it.
      popoverProps={{ onOpen: () => setOpen(true), onClose: () => setOpen(false) }}
      data-mantine-stop-propagation={open || undefined}
    />
  );
}
