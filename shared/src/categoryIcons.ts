/** The icons a category can have. Stored by key; the client decides how each one is drawn. */
export const CATEGORY_ICON_KEYS = [
  'cart', 'home', 'bulb', 'bus', 'repeat', 'fork', 'bag', 'health', 'movie', 'plane',
  'receipt', 'dots', 'briefcase', 'coins', 'exchange', 'chart', 'tag', 'car', 'fuel', 'train',
  'bike', 'coffee', 'pizza', 'shirt', 'gift', 'paw', 'baby', 'school', 'book', 'gym',
  'music', 'game', 'phone', 'wifi', 'water', 'flame', 'tool', 'sofa', 'shield', 'bank',
] as const;
export type CategoryIconKey = (typeof CATEGORY_ICON_KEYS)[number];
