import { config } from '../../config.js';
import { db, pgp } from '../../db.js';
import { AppError } from '../../lib/errors.js';
import type { ImportResult } from '../../types.js';
import type { ImportRequestInput } from './schema.js';

interface DummyProduct {
  id: number;
  title: string;
  price: number;
  description?: string | null;
  thumbnail?: string;
  images?: string[];
  sku?: string;
}

interface ProductRow {
  sku: string;
  title: string;
  image: string;
  price: number;
  description: string | null;
}

/**
 * Pulls one page from DummyJSON and inserts it.
 * `ON CONFLICT (sku) DO NOTHING` makes the import idempotent: re-running it never
 * creates duplicate SKUs and never overwrites local edits.
 */
export async function importProducts(
  input: ImportRequestInput,
): Promise<ImportResult> {
  const products = await fetchDummyProducts(input.limit, input.skip);
  const rows = products.map(toProductRow).filter((row): row is ProductRow => row !== null);

  if (rows.length === 0) {
    return { fetched: products.length, inserted: 0, skipped: 0 };
  }

  const query =
    pgp.helpers.insert(
      rows,
      ['sku', 'title', 'image', 'price', 'description'],
      'products',
    ) + ' ON CONFLICT (sku) DO NOTHING';

  const result = await db.result(query);

  return {
    fetched: products.length,
    inserted: result.rowCount,
    skipped: rows.length - result.rowCount,
  };
}

async function fetchDummyProducts(
  limit: number,
  skip: number,
): Promise<DummyProduct[]> {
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
  return body.products ?? [];
}

function toProductRow(product: DummyProduct): ProductRow | null {
  const image = product.thumbnail ?? product.images?.[0];
  if (!image || !product.title) {
    return null;
  }

  return {
    sku: product.sku?.trim() || `DJS-${product.id}`,
    title: product.title,
    image,
    price: Number(product.price) || 0,
    description: product.description?.trim() || null,
  };
}
