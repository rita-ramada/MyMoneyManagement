/** Bank against investments. Decorative: the amounts are written next to it. Nothing when they aren't parts of a whole. */
export function SplitBar({ bankCents, investmentsCents }: { bankCents: number; investmentsCents: number }) {
  const total = bankCents + investmentsCents;
  if (bankCents < 0 || investmentsCents < 0 || total <= 0) return null;
  const width = (cents: number) => `${(cents / total) * 100}%`;
  return (
    <div className="split-bar" data-testid="split-bar" aria-hidden="true">
      {bankCents > 0 && <span style={{ width: width(bankCents), background: 'var(--mm-chart-accent)' }} />}
      {investmentsCents > 0 && <span style={{ width: width(investmentsCents), background: 'var(--mm-chart-main)' }} />}
    </div>
  );
}
