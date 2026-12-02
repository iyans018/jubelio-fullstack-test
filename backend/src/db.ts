import pgPromise, { type IBaseProtocol } from 'pg-promise';
import { config } from './config.js';

const pgp = pgPromise({
  // Keep noisy "connection terminated" messages readable during development.
  error(error, context) {
    if (context) {
      console.error('[db]', context, error.message);
    }
  },
});

export const db = pgp(config.databaseUrl);

/**
 * Anything that can run raw SQL: the root database or a transaction task.
 * Repositories accept this instead of importing `db` themselves, so a service
 * can bind them to one transaction and keep `FOR UPDATE` locks until COMMIT.
 */
export type Executor = IBaseProtocol<unknown>;

export async function withTransaction<T>(
  work: (tx: Executor) => Promise<T>,
): Promise<T> {
  return db.tx((t) => work(t));
}

export { pgp };
