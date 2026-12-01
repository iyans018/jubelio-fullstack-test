import type { ITask } from 'pg-promise';
import { db } from '../../db.js';
import { insufficientStock, notFound } from '../../lib/errors.js';
import {
  paged,
  toOffset,
  type PaginationInput,
} from '../../lib/pagination.js';
import type { Adjustment, Paged } from '../../types.js';
import type {
  AdjustmentCreateInput,
  AdjustmentUpdateInput,
} from './schema.js';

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

interface AdjustmentRow {
  id: number;
  sku: string;
  qty: number;
  note: string | null;
}

export async function listAdjustments(
  pagination: PaginationInput,
  sku?: string,
): Promise<Paged<Adjustment>> {
  const params: unknown[] = [];
  let where = '';

  if (sku) {
    params.push(sku);
    where = 'WHERE a.sku = $1';
  }

  const countRow = await db.one<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM adjustment_transactions a
     ${where}`,
    params,
  );

  const rows = await db.any<Adjustment>(
    `${ADJUSTMENT_SELECT}
     ${where}
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, pagination.limit, toOffset(pagination)],
  );

  return paged(rows, countRow.total, pagination);
}

export async function getAdjustment(id: number): Promise<Adjustment> {
  return db.task((t) => fetchAdjustment(t, id));
}

export async function createAdjustment(
  input: AdjustmentCreateInput,
): Promise<Adjustment> {
  return db.tx(async (t) => {
    // Locks the product row until COMMIT, serializing all stock writes for this SKU.
    const stock = await lockStock(t, input.sku);

    if (stock + input.qty < 0) {
      throw insufficientStock(stock);
    }

    const inserted = await t.one<{ id: number }>(
      `INSERT INTO adjustment_transactions (sku, qty, note)
       VALUES ($1, $2, $3)
       RETURNING id::int AS id`,
      [input.sku, input.qty, input.note ?? null],
    );

    return fetchAdjustment(t, inserted.id);
  });
}

export async function updateAdjustment(
  id: number,
  patch: AdjustmentUpdateInput,
): Promise<Adjustment> {
  return db.tx(async (t) => {
    const existing = await t.oneOrNone<AdjustmentRow>(
      'SELECT id::int AS id, sku, qty::int AS qty, note FROM adjustment_transactions WHERE id = $1',
      [id],
    );

    if (!existing) {
      throw notFound(`Adjustment ${id} not found`, 'ADJUSTMENT_NOT_FOUND');
    }

    // Lock first, then re-read: the row value must be read after the lock is held.
    const stock = await lockStock(t, existing.sku);

    const current = await t.oneOrNone<AdjustmentRow>(
      'SELECT id::int AS id, sku, qty::int AS qty, note FROM adjustment_transactions WHERE id = $1',
      [id],
    );

    if (!current) {
      throw notFound(`Adjustment ${id} not found`, 'ADJUSTMENT_NOT_FOUND');
    }

    const nextQty = patch.qty ?? current.qty;

    if (stock - current.qty + nextQty < 0) {
      throw insufficientStock(stock);
    }

    await t.none(
      `UPDATE adjustment_transactions
       SET qty = $1, note = $2
       WHERE id = $3`,
      [nextQty, patch.note === undefined ? current.note : patch.note, id],
    );

    return fetchAdjustment(t, id);
  });
}

export async function deleteAdjustment(id: number): Promise<void> {
  await db.tx(async (t) => {
    const existing = await t.oneOrNone<AdjustmentRow>(
      'SELECT id::int AS id, sku, qty::int AS qty, note FROM adjustment_transactions WHERE id = $1',
      [id],
    );

    if (!existing) {
      throw notFound(`Adjustment ${id} not found`, 'ADJUSTMENT_NOT_FOUND');
    }

    const stock = await lockStock(t, existing.sku);

    const current = await t.oneOrNone<AdjustmentRow>(
      'SELECT id::int AS id, sku, qty::int AS qty, note FROM adjustment_transactions WHERE id = $1',
      [id],
    );

    if (!current) {
      throw notFound(`Adjustment ${id} not found`, 'ADJUSTMENT_NOT_FOUND');
    }

    // Removing this row leaves the product at `stock - current.qty`.
    if (stock - current.qty < 0) {
      throw insufficientStock(stock);
    }

    await t.none('DELETE FROM adjustment_transactions WHERE id = $1', [id]);
  });
}

/**
 * Takes a row lock on the product and returns its current derived stock.
 * The caller must be inside a transaction, otherwise the lock is released immediately.
 */
async function lockStock(t: ITask<unknown>, sku: string): Promise<number> {
  const product = await t.oneOrNone<{ id: number }>(
    'SELECT id::int AS id FROM products WHERE sku = $1 FOR UPDATE',
    [sku],
  );

  if (!product) {
    throw notFound(`Product with SKU "${sku}" not found`, 'PRODUCT_NOT_FOUND');
  }

  const row = await t.one<{ stock: number }>(
    `SELECT COALESCE(SUM(qty), 0)::int AS stock
     FROM adjustment_transactions
     WHERE sku = $1`,
    [sku],
  );

  return row.stock;
}

async function fetchAdjustment(
  t: ITask<unknown>,
  id: number,
): Promise<Adjustment> {
  const row = await t.oneOrNone<Adjustment>(`${ADJUSTMENT_SELECT} WHERE a.id = $1`, [
    id,
  ]);

  if (!row) {
    throw notFound(`Adjustment ${id} not found`, 'ADJUSTMENT_NOT_FOUND');
  }

  return row;
}
