import { useQuery } from '@tanstack/react-query';
import { api } from '../api';

/** Used by many rows of a page at once: the list is only fetched again after a change to categories. */
export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: api.listCategories, staleTime: Infinity });
