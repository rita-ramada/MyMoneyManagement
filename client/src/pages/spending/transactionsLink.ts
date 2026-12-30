/** The transactions behind a month's figures. */
export function transactionsLink(month: string, accountId?: number, uncategorized = false): string {
  const p = new URLSearchParams();
  if (uncategorized) p.set('categoryId', 'none');
  p.set('month', month);
  if (accountId !== undefined) p.set('accountId', String(accountId));
  return `/transactions?${p}`;
}
