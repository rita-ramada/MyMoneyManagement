import { formatEuros } from '../format';

/** A headline amount: large and thin, with small cents. Without `size` it fits the screen (styles.css). */
export function BigMoney({ cents, size }: { cents: number; size?: number }) {
  const text = formatEuros(cents);
  const comma = text.lastIndexOf(',');
  return (
    <span className="big-money" style={size ? { fontSize: size } : undefined}>
      {text.slice(0, comma)}<span className="big-money-cents">{text.slice(comma)}</span>
    </span>
  );
}
