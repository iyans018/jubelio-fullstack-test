import {
  paged,
  toOffset,
  type PaginationInput,
} from '../../lib/pagination.js';
import type {
  Adjustment,
  CreateAdjustmentInput,
  Paged,
} from '../../types.js';
import type { Executor } from '../unit-of-work.js';

const ADJUSTMENT_SELECT = `
  SELECT
    a.id::int AS id,
    a.sku,
    p.title AS product_title,
    a.qty::int AS qty,
    a.note,
    a.created_at
  FROM adjustment_transactions a
  JOIN products p ON p.sku = a.sku
`;

export interface AdjustmentRow {
  id: number;
  sku: string;
  qty: number;
  note: string | null;
}

export function createAdjustmentRepository(executor: Executor) {
  return {
    async list(
      pagination: PaginationInput,
      sku?: string,
    ): Promise<Paged<Adjustment>> {
      const params: unknown[] = [];
      let where = '';

      if (sku) {
        params.push(sku);
        where = 'WHERE a.sku = $1';
      }

      const countRow = await executor.one<{ total: number }>(
        `SELECT COUNT(*)::int AS total
         FROM adjustment_transactions a
         ${where}`,
        params,
      );

      const rows = await executor.any<Adjustment>(
        `${ADJUSTMENT_SELECT}
         ${where}
         ORDER BY a.created_at DESC, a.id DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, pagination.limit, toOffset(pagination)],
      );

      return paged(rows, countRow.total, pagination);
    },

    async findById(id: number): Promise<AdjustmentRow | null> {
      return executor.oneOrNone<AdjustmentRow>(
        `SELECT id::int AS id, sku, qty::int AS qty, note
         FROM adjustment_transactions
         WHERE id = $1`,
        [id],
      );
    },

    /** Full row joined with the product, for API responses. */
    async getById(id: number): Promise<Adjustment | null> {
      return executor.oneOrNone<Adjustment>(
        `${ADJUSTMENT_SELECT} WHERE a.id = $1`,
        [id],
      );
    },

    /** Current derived stock for a SKU. Call after acquiring the product lock. */
    async sumQtyBySku(sku: string): Promise<number> {
      const row = await executor.one<{ stock: number }>(
        `SELECT COALESCE(SUM(qty), 0)::int AS stock
         FROM adjustment_transactions
         WHERE sku = $1`,
        [sku],
      );
      return row.stock;
    },

    async insert(input: CreateAdjustmentInput): Promise<number> {
      const row = await executor.one<{ id: number }>(
        `INSERT INTO adjustment_transactions (sku, qty, note)
         VALUES ($1, $2, $3)
         RETURNING id::int AS id`,
        [input.sku, input.qty, input.note ?? null],
      );
      return row.id;
    },

    async update(id: number, qty: number, note: string | null): Promise<void> {
      await executor.none(
        'UPDATE adjustment_transactions SET qty = $1, note = $2 WHERE id = $3',
        [qty, note, id],
      );
    },

    async remove(id: number): Promise<void> {
      await executor.none('DELETE FROM adjustment_transactions WHERE id = $1', [
        id,
      ]);
    },
  };
}

export type AdjustmentRepository = ReturnType<typeof createAdjustmentRepository>;
