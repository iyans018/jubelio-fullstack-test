-- 001_init.sql
-- Core catalog + stock ledger.
-- `stock` is never stored as a mutable column: it is always SUM(qty) of the
-- adjustments for a SKU, so it cannot drift out of sync.

CREATE TABLE IF NOT EXISTS products (
  id          BIGSERIAL PRIMARY KEY,
  sku         TEXT        NOT NULL UNIQUE,
  title       TEXT        NOT NULL,
  image       TEXT        NOT NULL,
  price       NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT products_sku_not_blank CHECK (length(btrim(sku)) > 0)
);

CREATE TABLE IF NOT EXISTS adjustment_transactions (
  id         BIGSERIAL PRIMARY KEY,
  sku        TEXT        NOT NULL REFERENCES products (sku) ON DELETE CASCADE,
  qty        INTEGER     NOT NULL CHECK (qty <> 0),
  note       TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Every stock read filters by sku, and the SUM() aggregate needs this index.
CREATE INDEX IF NOT EXISTS adjustment_transactions_sku_idx
  ON adjustment_transactions (sku);

-- Keep products.updated_at fresh without application code.
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS products_set_updated_at ON products;
CREATE TRIGGER products_set_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();
