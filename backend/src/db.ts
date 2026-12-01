import pgPromise from 'pg-promise';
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

export { pgp };
