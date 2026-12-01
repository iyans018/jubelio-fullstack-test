-- 002_seed_demo.sql
-- A few demo rows so the UI is not empty before the first DummyJSON import.

INSERT INTO products (sku, title, image, price, description) VALUES
  ('DEMO-001', 'Demo Wireless Mouse', 'https://cdn.dummyjson.com/product-images/1/thumbnail.jpg', 24.99, 'Seed data, safe to delete.'),
  ('DEMO-002', 'Demo Mechanical Keyboard', 'https://cdn.dummyjson.com/product-images/2/thumbnail.jpg', 89.50, 'Seed data, safe to delete.')
ON CONFLICT (sku) DO NOTHING;

INSERT INTO adjustment_transactions (sku, qty, note) VALUES
  ('DEMO-001', 10, 'Initial stock'),
  ('DEMO-001', -3, 'Sample sale'),
  ('DEMO-002', 5, 'Initial stock')
ON CONFLICT DO NOTHING;
