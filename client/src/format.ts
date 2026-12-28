const eur = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' });

export function formatEuros(cents: number): string {
  return eur.format(cents / 100);
}

/**
 * A number pasted from a bank page or a spreadsheet: "12,30", "12.30", "1.234,50", "1 234,50 €".
 * A dot followed by exactly 3 digits groups thousands, as in Portugal. Null when unsure,
 * including more than `decimals` digits after the separator ("12,345" may mean twelve thousand).
 */
export function parsePastedNumber(input: string, decimals: number): number | null {
  const s = input.replace(/[\s€%]/g, '').replace(/^\u2212/, '-');
  if ((/[.,](\d+)$/.exec(s)?.[1].length ?? 0) > decimals && !/^[+-]?\d{1,3}(\.\d{3})+$/.test(s)) return null;
  if (/^[+-]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'));
  if (/^[+-]?\d+([.,]\d+)?$/.test(s)) return Number(s.replace(',', '.'));
  return null;
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function currentMonthIso(): string {
  return todayIso().slice(0, 7);
}
