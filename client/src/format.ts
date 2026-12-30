const eur = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' });

export function formatEuros(cents: number): string {
  return eur.format(cents / 100);
}

const pct = new Intl.NumberFormat('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** One decimal and no sign: 8.94 is "8,9". */
export const formatPct = (n: number): string => pct.format(n);

/**
 * Reads a number typed or pasted: "12,30", "12.30", "1.234,50", "1,234.50", "1 234,50 €".
 * Null when it can't be read with certainty, or has more than `decimals` decimals; never a guess.
 * With `grouping`, a dot before exactly 3 digits separates thousands, as in Portugal ("1.234").
 */
export function parseNumber(input: string, { decimals, grouping }: { decimals: number; grouping: boolean }): number | null {
  const s = input.replace(/[\s€%]/g, '').replace(/^\u2212/, '-');
  const tail = `\\d{1,${decimals}}`;
  if (new RegExp(`^-?\\d+([.,](${tail})?)?$`).test(s)) return Number(s.replace(',', '.'));
  if (!grouping) return null;
  if (new RegExp(`^-?[1-9]\\d{0,2}(\\.\\d{3})+(,${tail})?$`).test(s)) return Number(s.replace(/\./g, '').replace(',', '.'));
  if (new RegExp(`^-?[1-9]\\d{0,2}(,\\d{3})+\\.${tail}$`).test(s)) return Number(s.replace(/,/g, ''));
  return null;
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function currentMonthIso(): string {
  return todayIso().slice(0, 7);
}

/** The month `delta` months later, or earlier when negative: ('2027-01', -1) is '2026-12'. */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const i = y * 12 + (m - 1) + delta;
  return `${String(Math.floor(i / 12)).padStart(4, '0')}-${String((i % 12) + 1).padStart(2, '0')}`;
}
