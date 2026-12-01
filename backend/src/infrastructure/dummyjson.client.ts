import { config } from '../config.js';
import { AppError } from '../lib/errors.js';
import type { ProductImportRow } from '../types.js';

interface DummyProduct {
  id: number;
  title: string;
  price: number;
  description?: string | null;
  thumbnail?: string;
  images?: string[];
  sku?: string;
}

/** Fetches one page from DummyJSON and normalizes it into product rows. */
export async function fetchDummyProductRows(
  limit: number,
  skip: number,
): Promise<ProductImportRow[]> {
  const url = new URL('/products', config.dummyJsonBaseUrl);
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('skip', String(skip));
  url.searchParams.set('select', 'id,title,price,description,thumbnail,images,sku');

  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  } catch (error) {
    throw new AppError(
      502,
      'IMPORT_UPSTREAM_UNAVAILABLE',
      `Could not reach DummyJSON: ${(error as Error).message}`,
    );
  }

  if (!response.ok) {
    throw new AppError(
      502,
      'IMPORT_UPSTREAM_ERROR',
      `DummyJSON responded with status ${response.status}`,
    );
  }

  const body = (await response.json()) as { products?: DummyProduct[] };
  return (body.products ?? []).map(toProductRow).filter(isProductRow);
}

function toProductRow(product: DummyProduct): ProductImportRow | null {
  const image = product.thumbnail ?? product.images?.[0];
  if (!image || !product.title) return null;

  return {
    sku: product.sku?.trim() || `DJS-${product.id}`,
    title: product.title,
    image,
    price: Number(product.price) || 0,
    description: product.description?.trim() || null,
  };
}

function isProductRow(row: ProductImportRow | null): row is ProductImportRow {
  return row !== null;
}
