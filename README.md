# Jubelio — Fullstack Engineer Project Test

Small web app that imports products from [DummyJSON](https://dummyjson.com/docs) into PostgreSQL,
then manages products and their stock adjustments.

Stack: **Node.js · Fastify · pg-promise (raw SQL, no ORM) · PostgreSQL · Next.js · Zustand · TypeScript**

---

## Quick start (runs on first try)

Requirements: Node.js >= 18.18, Docker (for the PostgreSQL container).

```bash
# 1. install dependencies (root + backend + frontend)
npm run setup

# 2. create the backend env file
cp backend/.env.example backend/.env

# 3. start PostgreSQL
npm run db:up

# 4. run migrations (creates tables + demo rows)
npm run migrate

# 5. run API (http://localhost:4000) and web (http://localhost:3000)
npm run dev
```

Then open <http://localhost:3000>. Use **Import from DummyJSON** on the Products page to fill the catalog.

> The compose file exposes PostgreSQL on host port **5433** (a local PostgreSQL or another
> container commonly occupies 5432). If you want a different port, change it in
> `docker-compose.yml` and in `DATABASE_URL` inside `backend/.env`.
> The frontend reads `NEXT_PUBLIC_API_URL` (defaults to `http://localhost:4000/api`), so a
> `frontend/.env.local` is optional.

Useful extra scripts:

| Command | What it does |
| --- | --- |
| `npm run db:down` | stop the database container |
| `npm run typecheck` | typecheck backend + frontend |
| `npm --prefix backend run test` | unit tests for the pure stock rules |
| `npm run build` | production build for both apps |

---

## Project structure

```
backend/
  migrations/          plain .sql migrations, applied in filename order
  src/
    interfaces/http/   Fastify routes + zod schemas (HTTP boundary)
    application/       use cases: orchestration only
      products/        list/detail/create/update/delete
      adjustments/     stock-changing use cases use the unit of work
      import/          orchestrates fetch + idempotent upsert
    domain/stock.ts    pure stock invariant (canApplyDelta, stockAfter) + unit test
    infrastructure/
      repositories/    all raw SQL; accept a transaction-aware executor
      unit-of-work.ts  withTransaction(): binds repositories to one tx
      dummyjson.client.ts  external API client + row normalization
    lib/               errors, pagination helpers
    plugins/           centralized error handler
    scripts/migrate.ts migration runner (tracked in schema_migrations)
frontend/
  src/app/             Next.js app router pages (/products, /adjustments)
  src/components/      card grid, table, modal, pagination, error banner
  src/lib/api.ts       typed fetch wrapper
  src/store/           Zustand stores (products, adjustments)
```

## API

Base URL: `http://localhost:4000/api`

| Method | Path | Description |
| --- | --- | --- |
| GET | `/health` | health check (no `/api` prefix) |
| GET | `/products?page=1&limit=8&search=` | paginated list, `stock` included |
| GET | `/products/:sku` | product detail |
| POST | `/products` | create (`sku`, `title`, `image`, `price`, `description?`) |
| PATCH | `/products/:sku` | update (sku is immutable) |
| DELETE | `/products/:sku` | delete + cascade its adjustments |
| POST | `/products/import` | import DummyJSON (`{ limit?, skip? }`, max 100) |
| GET | `/adjustments?page=1&limit=10` | paginated list |
| GET | `/adjustments/:id` | adjustment detail |
| POST | `/adjustments` | create `{ sku, qty, note? }` (`qty` != 0) |
| PATCH | `/adjustments/:id` | update `{ qty?, note? }` |
| DELETE | `/adjustments/:id` | delete, rejected if stock would go below 0 |

Errors are always shaped as:

```json
{ "error": { "code": "INSUFFICIENT_STOCK", "message": "Stock cannot go below 0 (current stock: 5)" } }
```

---

## Stock rules and how concurrency is handled

Rules implemented:

1. `stock` is never stored as a mutable column. It is always **derived**: `SUM(qty)` over
   `adjustment_transactions` for that SKU. There is no counter to update, so it cannot drift.
2. `stock` can never go below 0 — on create, update **and** delete of an adjustment.
3. Deleting a product cascades its adjustments (`ON DELETE CASCADE`).
4. Importing never creates duplicate SKUs (`ON CONFLICT (sku) DO NOTHING`).

### The concurrency problem

Two requests adjusting the same SKU at the same time must not both pass the "stock >= 0" check.
Reading the sum and then inserting in two separate statements is a classic read-modify-write race.

### The approach

Every stock-changing operation runs inside one transaction and takes a **row lock on the product**
before touching its adjustments:

```sql
BEGIN;
  SELECT id FROM products WHERE sku = $1 FOR UPDATE;   -- serializes all writers for this SKU
  SELECT COALESCE(SUM(qty), 0) FROM adjustment_transactions WHERE sku = $1; -- stock now
  -- if stock + delta < 0 -> ROLLBACK with 409
  INSERT INTO adjustment_transactions (sku, qty) VALUES ($1, $2);
COMMIT;
```

In code this is split across the layers:

- `domain/stock.ts` holds the pure invariant (`canApplyDelta`) and is unit-tested.
- `application/adjustments/adjustment.usecases.ts` orchestrates the lock, rule check and write.
- `infrastructure/unit-of-work.ts` (`withTransaction`) binds both repositories to the same
  transaction task, so the lock and the write share one connection.

Because `pg-promise`'s `db.tx()` pins one connection for the whole callback, the `FOR UPDATE`
row lock is held until `COMMIT`. A second concurrent request for the same SKU blocks on
`SELECT ... FOR UPDATE`, then re-reads the sum *after* the first transaction committed, so it sees
the updated stock and is rejected if the result would be negative.

Locks are taken per SKU (product row), not per table, so adjustments for different products still
run in parallel.

Adjustment **update** (qty changed) and **delete** use the same pattern: lock the product, compute
`stock - oldQty + newQty`, reject if negative.

Example from the brief: stock is 5, two `-5` requests arrive together → the first commits and
stock becomes 0, the second sees 0 and is rejected with `409 INSUFFICIENT_STOCK`.

> Note: `qty` has a `CHECK (qty <> 0)` constraint, so a zero-quantity adjustment is rejected in
> the database as well as in the API layer.

---

## Notes

- **No ORM**: all queries are raw SQL via `pg-promise` (`db.one`, `db.many`, `db.none`, `db.tx`).
- **SKU is immutable**: `PATCH /products/:sku` ignores/rejects a `sku` change, and the DB has a
  unique constraint on it.
- **Import is idempotent**: re-running the import skips SKUs that already exist, so local edits are
  not overwritten and no duplicates appear.
- The card grid uses infinite scroll (8 per page) for products; the adjustments table is paginated
  (10 per page) with server-side pagination.
