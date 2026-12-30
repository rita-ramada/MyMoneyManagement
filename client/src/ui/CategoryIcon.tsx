import { IconQuestionMark } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { CATEGORY_ICONS, iconKey } from './categoryIcons';

interface Props {
  /** Null for uncategorized. */
  categoryId: number | null;
  size?: number;
}

/** Decorative: always sits next to the category's name. */
export function CategoryIcon({ categoryId, size = 28 }: Props) {
  // Many of these on a page: the list is only fetched again after a change to categories.
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.listCategories, staleTime: Infinity });
  const key = iconKey(categories.data?.find((c) => c.id === categoryId)?.icon);
  const Icon = categoryId === null ? IconQuestionMark : CATEGORY_ICONS[key].icon;
  return (
    <span className="category-icon" aria-hidden="true" data-icon={categoryId === null ? 'unknown' : key} style={{ width: size, height: size }}>
      <Icon size={Math.round(size * 0.58)} stroke={1.8} />
    </span>
  );
}
