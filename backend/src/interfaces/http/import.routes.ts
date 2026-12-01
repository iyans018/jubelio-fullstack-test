import type { FastifyPluginAsync } from 'fastify';
import { importProducts } from '../../application/import/import.usecases.js';
import { importRequestSchema } from './import.schema.js';

const importRoutes: FastifyPluginAsync = async (app) => {
  app.post('/', async (request, reply) => {
    const input = importRequestSchema.parse(request.body ?? {});
    const result = await importProducts(input);
    return reply.status(201).send({ data: result });
  });
};

export default importRoutes;
