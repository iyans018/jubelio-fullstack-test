import { db } from '../../db.js';
import { canApplyDelta } from '../../domain/stock.js';
import { createAdjustmentRepository } from '../../infrastructure/repositories/adjustment.repository.js';
import { createProductRepository } from '../../infrastructure/repositories/product.repository.js';
import { withTransaction } from '../../infrastructure/unit-of-work.js';
import { insufficientStock, notFound } from '../../lib/errors.js';
import type { PaginationInput } from '../../lib/pagination.js';
import type {
  Adjustment,
  CreateAdjustmentInput,
  Paged,
  UpdateAdjustmentInput,
} from '../../types.js';

export function listAdjustments(
  pagination: PaginationInput,
  sku?: string,
): Promise<Paged<Adjustment>> {
  return createAdjustmentRepository(db).list(pagination, sku);
}

export async function getAdjustment(id: number): Promise<Adjustment> {
  const adjustment = await createAdjustmentRepository(db).getById(id);
  if (!adjustment) {
    throw notFound(`Adjustment ${id} not found`, 'ADJUSTMENT_NOT_FOUND');
  }
  return adjustment;
}

/**
 * All writes bind both repositories to ONE transaction. The product row lock
 * (FOR UPDATE) is therefore held until COMMIT, serializing stock writes per SKU.
 */
export async function createAdjustment(
  input: CreateAdjustmentInput,
): Promise<Adjustment> {
  return withTransaction(async (tx) => {
    const products = createProductRepository(tx);
    const adjustments = createAdjustmentRepository(tx);

    if (!(await products.lockBySku(input.sku))) {
      throw notFound(
        `Product with SKU "${input.sku}" not found`,
        'PRODUCT_NOT_FOUND',
      );
    }

    const stock = await adjustments.sumQtyBySku(input.sku);
    if (!canApplyDelta(stock, input.qty)) throw insufficientStock(stock);

    const id = await adjustments.insert(input);
    return requireAdjustment(adjustments.getById(id), id);
  });
}

export async function updateAdjustment(
  id: number,
  patch: UpdateAdjustmentInput,
): Promise<Adjustment> {
  return withTransaction(async (tx) => {
    const products = createProductRepository(tx);
    const adjustments = createAdjustmentRepository(tx);

    // The SKU of an adjustment never changes, so it can be read before locking.
    const before = await requireRow(adjustments.findById(id), id);

    if (!(await products.lockBySku(before.sku))) {
      throw notFound(
        `Product with SKU "${before.sku}" not found`,
        'PRODUCT_NOT_FOUND',
      );
    }

    // Re-read after the lock: another transaction may have just committed.
    const current = await requireRow(adjustments.findById(id), id);
    const nextQty = patch.qty ?? current.qty;
    const stock = await adjustments.sumQtyBySku(current.sku);

    // Changing qty from old to new is a delta, not an absolute value.
    if (!canApplyDelta(stock, nextQty - current.qty)) {
      throw insufficientStock(stock);
    }

    await adjustments.update(
      id,
      nextQty,
      patch.note === undefined ? current.note : patch.note,
    );

    return requireAdjustment(adjustments.getById(id), id);
  });
}

export async function deleteAdjustment(id: number): Promise<void> {
  await withTransaction(async (tx) => {
    const products = createProductRepository(tx);
    const adjustments = createAdjustmentRepository(tx);

    const before = await requireRow(adjustments.findById(id), id);

    if (!(await products.lockBySku(before.sku))) {
      throw notFound(
        `Product with SKU "${before.sku}" not found`,
        'PRODUCT_NOT_FOUND',
      );
    }

    const current = await requireRow(adjustments.findById(id), id);
    const stock = await adjustments.sumQtyBySku(current.sku);

    // Removing this row applies a delta of -current.qty.
    if (!canApplyDelta(stock, -current.qty)) {
      throw insufficientStock(stock);
    }

    await adjustments.remove(id);
  });
}

function notFoundError(id: number) {
  return notFound(`Adjustment ${id} not found`, 'ADJUSTMENT_NOT_FOUND');
}

async function requireRow<T extends { sku: string }>(
  row: Promise<T | null>,
  id: number,
): Promise<T> {
  const found = await row;
  if (!found) throw notFoundError(id);
  return found;
}

async function requireAdjustment(
  row: Promise<Adjustment | null>,
  id: number,
): Promise<Adjustment> {
  const found = await row;
  if (!found) throw notFoundError(id);
  return found;
}
