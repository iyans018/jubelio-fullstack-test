import { db } from '../../db.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import {
  paged,
  toOffset,
  type PaginationInput,
} from '../../lib/pagination.js';
import type { Paged, Product } from '../../types.js';
import type { ProductCreateInput, ProductUpdateInput } from './schema.js';

/**
 * `stock` is derived, never stored: SUM(qty) over this product's adjustments.
 * Grouping by the primary key lets Postgres select the other product columns.
 */
const PRODUCT_SELECT = `
  SELECT
    p.id::int AS id,
    p.sku,
    p.title,
    p.image,
    p.price::float8 AS price,
    p.description,
    p.created_at,
    p.updated_at,
    COALESCE(SUM(a.qty), 0)::int AS stock
  FROM products p
  LEFT JOIN adjustment_transactions a ON a.sku = p.sku
`;

export async function listProducts(
  pagination: PaginationInput,
  search?: string,
): Promise<Paged<Product>> {
  const params: unknown[] = [];
  let where = '';

  if (search) {
    params.push(`%${search}%`);
    const ref = `$${params.length}`;
    where = `WHERE p.sku ILIKE ${ref} OR p.title ILIKE ${ref}`;
  }

  const countRow = await db.one<{ total: number }>(
    `SELECT COUNT(*)::int AS total FROM products p ${where}`,
    params,
  );

  const rows = await db.any<Product>(
    `${PRODUCT_SELECT}
     ${where}
     GROUP BY p.id
     ORDER BY p.created_at DESC, p.id DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, pagination.limit, toOffset(pagination)],
  );

  return paged(rows, countRow.total, pagination);
}

export async function getProduct(sku: string): Promise<Product> {
  const row = await db.oneOrNone<Product>(
    `${PRODUCT_SELECT} WHERE p.sku = $1 GROUP BY p.id`,
    [sku],
  );

  if (!row) {
    throw notFound(`Product with SKU "${sku}" not found`, 'PRODUCT_NOT_FOUND');
  }

  return row;
}

export async function createProduct(input: ProductCreateInput): Promise<Product> {
  const inserted = await db.oneOrNone<{ sku: string }>(
    `INSERT INTO products (sku, title, image, price, description)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (sku) DO NOTHING
     RETURNING sku`,
    [input.sku, input.title, input.image, input.price, input.description ?? null],
  );

  if (!inserted) {
    throw conflict(`SKU "${input.sku}" already exists`, 'DUPLICATE_SKU');
  }

  return getProduct(inserted.sku);
}

export async function updateProduct(
  sku: string,
  patch: ProductUpdateInput,
): Promise<Product> {
  const sets: string[] = [];
  const params: unknown[] = [];

  for (const key of ['title', 'image', 'price', 'description'] as const) {
    const value = patch[key];
    if (value !== undefined) {
      params.push(value);
      sets.push(`${key} = $${params.length}`);
    }
  }

  if (sets.length === 0) {
    throw badRequest('No updatable fields were provided');
  }

  params.push(sku);
  const updated = await db.oneOrNone<{ sku: string }>(
    `UPDATE products SET ${sets.join(', ')}
     WHERE sku = $${params.length}
     RETURNING sku`,
    params,
  );

  if (!updated) {
    throw notFound(`Product with SKU "${sku}" not found`, 'PRODUCT_NOT_FOUND');
  }

  return getProduct(updated.sku);
}

export async function deleteProduct(sku: string): Promise<void> {
  // adjustment_transactions.sku has ON DELETE CASCADE, so this also removes them.
  const result = await db.result('DELETE FROM products WHERE sku = $1', [sku]);

  if (result.rowCount === 0) {
    throw notFound(`Product with SKU "${sku}" not found`, 'PRODUCT_NOT_FOUND');
  }
}
