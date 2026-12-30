/** Decorative: always sits next to the category's name. */
export function CategoryDot(_props: { categoryId: number | null }) {
  return <span className="dot" aria-hidden="true" style={{ background: 'var(--mm-chart-main)' }} />;
}
