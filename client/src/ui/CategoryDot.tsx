import { categoryColor } from './categoryColor';

/** Decorative: always sits next to the category's name. */
export function CategoryDot({ categoryId }: { categoryId: number | null }) {
  return <span className="dot" aria-hidden="true" style={{ background: categoryColor(categoryId) }} />;
}
