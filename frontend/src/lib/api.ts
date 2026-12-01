import type {
  Adjustment,
  ImportResult,
  Paged,
  Product,
} from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Something went wrong';
}

export interface ProductPayload {
  sku: string;
  title: string;
  image: string;
  price: number;
  description?: string | null;
}

export type ProductPatch = Partial<Omit<ProductPayload, 'sku'>>;

export interface AdjustmentPayload {
  sku: string;
  qty: number;
  note?: string | null;
}

export interface AdjustmentPatch {
  qty?: number;
  note?: string | null;
}

interface ListParams {
  page?: number;
  limit?: number;
  search?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    cache: 'no-store',
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const body = (await response.json().catch(() => null)) as
    | { error?: { code?: string; message?: string } }
    | null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      body?.error?.code ?? 'REQUEST_FAILED',
      body?.error?.message ?? `Request failed with status ${response.status}`,
    );
  }

  return body as T;
}

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const result = search.toString();
  return result ? `?${result}` : '';
}

export const api = {
  products: {
    list: (params: ListParams = {}) =>
      request<Paged<Product>>(`/products${queryString({ ...params })}`),

    get: async (sku: string) =>
      (
        await request<{ data: Product }>(
          `/products/${encodeURIComponent(sku)}`,
        )
      ).data,

    create: async (payload: ProductPayload) =>
      (
        await request<{ data: Product }>('/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      ).data,

    update: async (sku: string, patch: ProductPatch) =>
      (
        await request<{ data: Product }>(
          `/products/${encodeURIComponent(sku)}`,
          { method: 'PATCH', body: JSON.stringify(patch) },
        )
      ).data,

    remove: (sku: string) =>
      request<void>(`/products/${encodeURIComponent(sku)}`, {
        method: 'DELETE',
      }),

    importFromDummyJson: async (limit = 100) =>
      (
        await request<{ data: ImportResult }>('/import', {
          method: 'POST',
          body: JSON.stringify({ limit }),
        })
      ).data,
  },

  adjustments: {
    list: (params: ListParams = {}) =>
      request<Paged<Adjustment>>(`/adjustments${queryString({ ...params })}`),

    get: async (id: number) =>
      (await request<{ data: Adjustment }>(`/adjustments/${id}`)).data,

    create: async (payload: AdjustmentPayload) =>
      (
        await request<{ data: Adjustment }>('/adjustments', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      ).data,

    update: async (id: number, patch: AdjustmentPatch) =>
      (
        await request<{ data: Adjustment }>(`/adjustments/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        })
      ).data,

    remove: (id: number) =>
      request<void>(`/adjustments/${id}`, { method: 'DELETE' }),
  },
};
