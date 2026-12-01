/** Row shape returned by the API. `stock` is always derived from adjustments. */
export interface Product {
  id: number;
  sku: string;
  title: string;
  image: string;
  price: number;
  description: string | null;
  stock: number;
  created_at: string;
  updated_at: string;
}

export interface Adjustment {
  id: number;
  sku: string;
  product_title?: string;
  qty: number;
  note: string | null;
  created_at: string;
}

export interface Paged<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
}

export interface ImportResult {
  fetched: number;
  inserted: number;
  skipped: number;
}

/** Shared input shapes (neutral types used by interfaces/application/infrastructure). */
export interface CreateProductInput {
  sku: string;
  title: string;
  image: string;
  price: number;
  description?: string | null;
}

export type UpdateProductInput = Partial<Omit<CreateProductInput, 'sku'>>;

export interface CreateAdjustmentInput {
  sku: string;
  qty: number;
  note?: string | null;
}

export interface UpdateAdjustmentInput {
  qty?: number;
  note?: string | null;
}

export interface ImportProductsInput {
  limit: number;
  skip: number;
}

/** A product normalized from DummyJSON, ready for a bulk insert. */
export interface ProductImportRow {
  sku: string;
  title: string;
  image: string;
  price: number;
  description: string | null;
}
