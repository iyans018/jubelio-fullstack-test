import type { IBaseProtocol } from 'pg-promise';
import { db } from '../db.js';

/**
 * Anything that can run raw SQL: the root database or a transaction task.
 * Repositories accept this instead of importing `db` themselves, so a use case
 * can bind them to one transaction and keep `FOR UPDATE` locks until COMMIT.
 */
export type Executor = IBaseProtocol<unknown>;

export async function withTransaction<T>(
  work: (tx: Executor) => Promise<T>,
): Promise<T> {
  return db.tx((t) => work(t));
}
