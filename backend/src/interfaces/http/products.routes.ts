import type { FastifyPluginAsync } from 'fastify';
import {
  createProduct,
  deleteProduct,
  getProduct,
  listProducts,
  updateProduct,
} from '../../application/products/product.usecases.js';
import { parsePagination } from '../../lib/pagination.js';
import {
  productCreateSchema,
  productQuerySchema,
  productUpdateSchema,
} from './products.schema.js';

const productRoutes: FastifyPluginAsync = async (app) => {
  app.get('/', async (request) => {
    const query = productQuerySchema.parse(request.query);
    const pagination = parsePagination(query as Record<string, unknown>, 8);
    return listProducts(pagination, query.search);
  });

  app.get<{ Params: { sku: string } }>('/:sku', async (request) => ({
    data: await getProduct(request.params.sku),
  }));

  app.post('/', async (request, reply) => {
    const input = productCreateSchema.parse(request.body);
    const product = await createProduct(input);
    return reply.status(201).send({ data: product });
  });

  app.patch<{ Params: { sku: string } }>('/:sku', async (request) => {
    const patch = productUpdateSchema.parse(request.body);
    return { data: await updateProduct(request.params.sku, patch) };
  });

  app.delete<{ Params: { sku: string } }>('/:sku', async (request, reply) => {
    await deleteProduct(request.params.sku);
    return reply.status(204).send();
  });
};

export default productRoutes;
