import { db } from '../../db.js';
import { createProductRepository } from '../../infrastructure/repositories/product.repository.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import type { PaginationInput } from '../../lib/pagination.js';
import type {
  CreateProductInput,
  Paged,
  Product,
  UpdateProductInput,
} from '../../types.js';

const repository = () => createProductRepository(db);

/** Read-only list: no transaction needed, so it stays deliberately thin. */
export function listProducts(
  pagination: PaginationInput,
  search?: string,
): Promise<Paged<Product>> {
  return repository().list(pagination, search);
}

export async function getProduct(sku: string): Promise<Product> {
  const product = await repository().findBySku(sku);
  if (!product) {
    throw notFound(`Product with SKU "${sku}" not found`, 'PRODUCT_NOT_FOUND');
  }
  return product;
}

export async function createProduct(input: CreateProductInput): Promise<Product> {
  const sku = await repository().insert(input);
  if (!sku) {
    throw conflict(`SKU "${input.sku}" already exists`, 'DUPLICATE_SKU');
  }
  return getProduct(sku);
}

export async function updateProduct(
  sku: string,
  patch: UpdateProductInput,
): Promise<Product> {
  if (Object.values(patch).every((value) => value === undefined)) {
    throw badRequest('No updatable fields were provided');
  }

  const updatedSku = await repository().update(sku, patch);
  if (!updatedSku) {
    throw notFound(`Product with SKU "${sku}" not found`, 'PRODUCT_NOT_FOUND');
  }
  return getProduct(updatedSku);
}

export async function deleteProduct(sku: string): Promise<void> {
  const deleted = await repository().remove(sku);
  if (!deleted) {
    throw notFound(`Product with SKU "${sku}" not found`, 'PRODUCT_NOT_FOUND');
  }
}
