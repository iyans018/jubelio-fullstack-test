import { pgp } from '../../db.js';
import {
  paged,
  toOffset,
  type PaginationInput,
} from '../../lib/pagination.js';
import type {
  CreateProductInput,
  Paged,
  Product,
  ProductImportRow,
  UpdateProductInput,
} from '../../types.js';
import type { Executor } from '../unit-of-work.js';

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

/**
 * All product SQL lives here. Pass a transaction task as `executor` when the
 * caller needs a lock held until COMMIT; otherwise pass the root `db`.
 */
export function createProductRepository(executor: Executor) {
  return {
    async list(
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

      const countRow = await executor.one<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM products p ${where}`,
        params,
      );

      const rows = await executor.any<Product>(
        `${PRODUCT_SELECT}
         ${where}
         GROUP BY p.id
         ORDER BY p.created_at DESC, p.id DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, pagination.limit, toOffset(pagination)],
      );

      return paged(rows, countRow.total, pagination);
    },

    async findBySku(sku: string): Promise<Product | null> {
      return executor.oneOrNone<Product>(
        `${PRODUCT_SELECT} WHERE p.sku = $1 GROUP BY p.id`,
        [sku],
      );
    },

    /** Returns false when the SKU does not exist. Must run inside a transaction. */
    async lockBySku(sku: string): Promise<boolean> {
      const row = await executor.oneOrNone<{ id: number }>(
        'SELECT id::int AS id FROM products WHERE sku = $1 FOR UPDATE',
        [sku],
      );
      return row !== null;
    },

    async insert(input: CreateProductInput): Promise<string | null> {
      const row = await executor.oneOrNone<{ sku: string }>(
        `INSERT INTO products (sku, title, image, price, description)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (sku) DO NOTHING
         RETURNING sku`,
        [
          input.sku,
          input.title,
          input.image,
          input.price,
          input.description ?? null,
        ],
      );
      return row?.sku ?? null;
    },

    async update(sku: string, patch: UpdateProductInput): Promise<string | null> {
      const sets: string[] = [];
      const params: unknown[] = [];

      for (const key of ['title', 'image', 'price', 'description'] as const) {
        if (patch[key] !== undefined) {
          params.push(patch[key]);
          sets.push(`${key} = $${params.length}`);
        }
      }

      if (sets.length === 0) return null;

      params.push(sku);
      const row = await executor.oneOrNone<{ sku: string }>(
        `UPDATE products SET ${sets.join(', ')}
         WHERE sku = $${params.length}
         RETURNING sku`,
        params,
      );
      return row?.sku ?? null;
    },

    async remove(sku: string): Promise<boolean> {
      // adjustment_transactions.sku has ON DELETE CASCADE.
      const result = await executor.result('DELETE FROM products WHERE sku = $1', [
        sku,
      ]);
      return result.rowCount > 0;
    },

    async insertMany(rows: ProductImportRow[]): Promise<number> {
      if (rows.length === 0) return 0;

      const query =
        pgp.helpers.insert(
          rows,
          ['sku', 'title', 'image', 'price', 'description'],
          'products',
        ) + ' ON CONFLICT (sku) DO NOTHING';

      const result = await executor.result(query);
      return result.rowCount;
    },
  };
}

export type ProductRepository = ReturnType<typeof createProductRepository>;
