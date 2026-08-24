import type { Recipe } from './api';

export function normalizeRecipes(data: Recipe[] | { items: Recipe[] } | undefined): Recipe[] {
  return Array.isArray(data) ? data : data?.items ?? [];
}
