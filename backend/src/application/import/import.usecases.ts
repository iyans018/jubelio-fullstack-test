import { db } from '../../db.js';
import { createProductRepository } from '../../infrastructure/repositories/product.repository.js';
import { fetchDummyProductRows } from '../../infrastructure/dummyjson.client.js';
import type { ImportProductsInput, ImportResult } from '../../types.js';

/**
 * Orchestrates the external client and the idempotent bulk upsert.
 * `ON CONFLICT (sku) DO NOTHING` lives in the repository, so re-running an
 * import never creates duplicate SKUs and never overwrites local edits.
 */
export async function importProducts(
  input: ImportProductsInput,
): Promise<ImportResult> {
  const rows = await fetchDummyProductRows(input.limit, input.skip);

  if (rows.length === 0) {
    return { fetched: 0, inserted: 0, skipped: 0 };
  }

  const inserted = await createProductRepository(db).insertMany(rows);

  return {
    fetched: rows.length,
    inserted,
    skipped: rows.length - inserted,
  };
}
