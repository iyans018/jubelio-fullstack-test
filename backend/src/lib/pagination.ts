import type { Paged } from '../types.js';

export const DEFAULT_LIMIT = 10;
export const MAX_LIMIT = 100;

export interface PaginationInput {
  page: number;
  limit: number;
}

/** Parses `?page=&limit=` defensively, clamping to safe bounds. */
export function parsePagination(
  query: Record<string, unknown>,
  defaultLimit = DEFAULT_LIMIT,
): PaginationInput {
  const page = Math.max(1, toInt(query.page, 1));
  const limit = Math.min(MAX_LIMIT, Math.max(1, toInt(query.limit, defaultLimit)));
  return { page, limit };
}

export function toOffset({ page, limit }: PaginationInput): number {
  return (page - 1) * limit;
}

export function paged<T>(
  data: T[],
  total: number,
  { page, limit }: PaginationInput,
): Paged<T> {
  return {
    data,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasMore: page * limit < total,
    },
  };
}

function toInt(value: unknown, fallback: number): number {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}
