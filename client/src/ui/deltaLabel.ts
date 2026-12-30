/** Change against the month before, such as "▲ 4%". */
export function deltaLabel(cents: number, prevCents: number): string {
  if (prevCents === 0) return cents > 0 ? 'new' : '—';
  const pct = Math.round(((cents - prevCents) / prevCents) * 100);
  if (pct === 0) return '0%';
  return `${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}%`;
}
