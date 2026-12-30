interface Props { values: number[]; color?: string }

const W = 300;
const H = 60;

/** Small trend line scaled to its own min/max. Nothing for fewer than 2 points. */
export function Sparkline({ values, color = 'var(--mm-chart-main)' }: Props) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [
    (i / (values.length - 1)) * W,
    H - 4 - ((v - min) / span) * (H - 8),
  ]);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return (
    <svg data-testid="sparkline" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height={64} aria-hidden="true">
      <path d={`${line} L${W} ${H} L0 ${H}Z`} fill={color} opacity={0.12} />
      <path d={line} fill="none" stroke={color} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
