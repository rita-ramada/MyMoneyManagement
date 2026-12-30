import { IconDots, IconQuestionMark } from '@tabler/icons-react';
import { CATEGORY_ICONS, iconKey } from './categoryIcons';
import { onRankColor, rankColor } from './rankColor';
import { useCategories } from './useCategories';

interface Props {
  /** Null for uncategorized. */
  categoryId: number | null;
  size?: number;
  /** Place in the ring, biggest 0: takes that slice's color. */
  rank?: number;
  /** For "Everything else". */
  rest?: boolean;
}

/** Decorative: always sits next to the category's name. */
export function CategoryIcon({ categoryId, size = 28, rank, rest = false }: Props) {
  const categories = useCategories();
  const key = rest ? 'rest' : categoryId === null ? 'unknown' : iconKey(categories.data?.find((c) => c.id === categoryId)?.icon);
  const Icon = key === 'rest' ? IconDots : key === 'unknown' ? IconQuestionMark : CATEGORY_ICONS[key].icon;
  const colors = rank === undefined ? undefined : { background: rankColor(rank), color: onRankColor(rank) };
  return (
    <span className="category-icon" aria-hidden="true" data-icon={key} style={{ width: size, height: size, ...colors }}>
      <Icon size={Math.round(size * 0.58)} stroke={1.8} />
    </span>
  );
}
