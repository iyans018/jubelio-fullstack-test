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

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

export interface Paged<T> {
  data: T[];
  meta: PageMeta;
}

export interface ImportResult {
  fetched: number;
  inserted: number;
  skipped: number;
}
