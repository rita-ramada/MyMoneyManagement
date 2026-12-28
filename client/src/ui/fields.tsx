import { NumberInput, type NumberInputProps } from '@mantine/core';
import { DateInput, type DateInputProps } from '@mantine/dates';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { useState, type ClipboardEvent } from 'react';
import { parsePastedNumber } from '../format';

dayjs.extend(customParseFormat);

type Shared<T> = Omit<T, 'value' | 'onChange' | 'defaultValue'>;

/** NumberInput reports text while a number is unfinished ("12.", "-") or ends in zeros ("12.50"). */
function toNumber(shown: string | number): number | null {
  if (shown === '' || shown === '-') return null;
  const n = Number(shown);
  return Number.isFinite(n) ? n : null;
}

interface DecimalProps extends Shared<NumberInputProps> {
  value: number | null;
  onChange: (value: number | null) => void;
  decimals: number;
  format: (value: number) => string;
}

function DecimalInput({ value, onChange, decimals, format, allowNegative = false, ...props }: DecimalProps) {
  // What was typed, kept while it still means `value`; otherwise the parent changed the value.
  const [typed, setTyped] = useState<string | number>('');
  const shown = toNumber(typed) === value ? typed : value === null ? '' : format(value);
  const change = (v: string | number) => { setTyped(v); onChange(toNumber(v)); };
  // The input itself would drop the dot of a pasted "12.30" and make it 1230.
  const paste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const n = parsePastedNumber(e.clipboardData.getData('text'), decimals);
    if (n !== null) change(format(allowNegative ? n : Math.abs(n)));
  };
  return (
    <NumberInput
      hideControls
      decimalSeparator=","
      allowedDecimalSeparators={[',', '.']}
      decimalScale={decimals}
      allowNegative={allowNegative}
      clampBehavior="none"
      {...props}
      value={shown}
      onChange={change}
      onPaste={paste}
    />
  );
}

interface EuroProps extends Shared<NumberInputProps> { cents: number | null; onChange: (cents: number | null) => void }

/** An amount in euros, kept in cents. Null while empty or unfinished. */
export function EuroInput({ cents, onChange, ...props }: EuroProps) {
  return (
    <DecimalInput
      {...props}
      decimals={2}
      format={(v) => v.toFixed(2)}
      value={cents === null ? null : cents / 100}
      onChange={(v) => onChange(v === null ? null : Math.round(v * 100))}
    />
  );
}

/** A percentage as typed: 2,5 is 2.5. */
export function PercentInput(props: Shared<NumberInputProps> & { value: number | null; onChange: (value: number | null) => void }) {
  return <DecimalInput {...props} decimals={3} format={(v) => String(Math.round(v * 1000) / 1000)} />;
}

const TYPED_DATES = ['D MMM YYYY', 'D MMMM YYYY', 'D/M/YYYY', 'D-M-YYYY', 'D.M.YYYY', 'YYYY-M-D'];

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
  return (
    <DateInput
      valueFormat="D MMM YYYY"
      dateParser={parseTypedDate}
      {...props}
      value={value}
      onChange={(v) => { if (v) onChange(v); }}
    />
  );
}
