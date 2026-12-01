import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, pgp } from '../db.js';

const here = dirname(fileURLToPath(import.meta.url));
// src/scripts -> backend/migrations (also works from dist/scripts).
const migrationsDir = resolve(here, '../../migrations');

async function main(): Promise<void> {
  await db.none(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename   TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  const appliedRows = await db.any<{ filename: string }>(
    'SELECT filename FROM schema_migrations',
  );
  const applied = new Set(appliedRows.map((row) => row.filename));

  const files = (await readdir(migrationsDir))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  let ran = 0;

  for (const file of files) {
    if (applied.has(file)) {
      console.log(`skip    ${file} (already applied)`);
      continue;
    }

    const sql = await readFile(join(migrationsDir, file), 'utf8');

    // One transaction per migration: it either fully applies or not at all.
    await db.tx(async (t) => {
      await t.none(sql);
      await t.none('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
    });

    ran += 1;
    console.log(`applied ${file}`);
  }

  console.log(
    ran === 0
      ? 'Database is up to date.'
      : `Done. Applied ${ran} migration(s).`,
  );
}

main()
  .catch((error: unknown) => {
    console.error('Migration failed:');
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    pgp.end();
  });
