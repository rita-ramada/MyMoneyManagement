import type { Category } from '@mmm/shared/src/types';
import { CATEGORY_ICON_KEYS } from '@mmm/shared/src/categoryIcons';
import { waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { api } from '../api';
import { renderWithProviders } from '../test-utils';
import { CategoryIcon } from './CategoryIcon';
import { CATEGORY_ICONS } from './categoryIcons';

vi.mock('../api', async (orig) => {
  const real = await orig<typeof import('../api')>();
  return { ...real, api: { ...real.api, listCategories: vi.fn() } };
});
const listCategories = vi.mocked(api.listCategories);

const category = (id: number, icon: string | null): Category => ({ id, name: `C${id}`, kind: 'expense', icon });
const shown = () => document.querySelector('[data-icon]')!;

beforeEach(() => {
  listCategories.mockReset();
  listCategories.mockResolvedValue([category(1, 'paw'), category(2, null), category(3, 'from-the-future')]);
});

test('shows the icon chosen for the category, to sighted people only', async () => {
  renderWithProviders(<CategoryIcon categoryId={1} />);
  await waitFor(() => expect(shown()).toHaveAttribute('data-icon', 'paw'));
  expect(shown()).toHaveAttribute('aria-hidden', 'true');
});

test.each([['no icon', 2], ['one this version does not know', 3], ['a category that is gone', 99]])('%s: the tag', async (_why, id) => {
  const { queryClient } = renderWithProviders(<CategoryIcon categoryId={id} />);
  await waitFor(() => expect(queryClient.getQueryData(['categories'])).toHaveLength(3));
  expect(shown()).toHaveAttribute('data-icon', 'tag');
});

test('uncategorized: a question mark', () => {
  renderWithProviders(<CategoryIcon categoryId={null} />);
  expect(shown()).toHaveAttribute('data-icon', 'unknown');
});

test('every icon has its own name to be picked by', () => {
  const labels = CATEGORY_ICON_KEYS.map((k) => CATEGORY_ICONS[k].label);
  expect(new Set(labels).size).toBe(CATEGORY_ICON_KEYS.length);
});
