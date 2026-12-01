import type { FastifyPluginAsync } from 'fastify';
import {
  createAdjustment,
  deleteAdjustment,
  getAdjustment,
  listAdjustments,
  updateAdjustment,
} from '../../application/adjustments/adjustment.usecases.js';
import { badRequest } from '../../lib/errors.js';
import { parsePagination } from '../../lib/pagination.js';
import {
  adjustmentCreateSchema,
  adjustmentQuerySchema,
  adjustmentUpdateSchema,
} from './adjustments.schema.js';

interface IdParams {
  id: string;
}

const adjustmentRoutes: FastifyPluginAsync = async (app) => {
  app.get('/', async (request) => {
    const query = adjustmentQuerySchema.parse(request.query);
    const pagination = parsePagination(query as Record<string, unknown>, 10);
    return listAdjustments(pagination, query.sku);
  });

  app.get<{ Params: IdParams }>('/:id', async (request) => ({
    data: await getAdjustment(parseId(request.params.id)),
  }));

  app.post('/', async (request, reply) => {
    const input = adjustmentCreateSchema.parse(request.body);
    const adjustment = await createAdjustment(input);
    return reply.status(201).send({ data: adjustment });
  });

  app.patch<{ Params: IdParams }>('/:id', async (request) => {
    const patch = adjustmentUpdateSchema.parse(request.body);
    return { data: await updateAdjustment(parseId(request.params.id), patch) };
  });

  app.delete<{ Params: IdParams }>('/:id', async (request, reply) => {
    await deleteAdjustment(parseId(request.params.id));
    return reply.status(204).send();
  });
};

function parseId(raw: string): number {
  const id = Number.parseInt(raw, 10);
  if (!Number.isInteger(id) || id <= 0) {
    throw badRequest(`Invalid adjustment id "${raw}"`, 'INVALID_ID');
  }
  return id;
}

export default adjustmentRoutes;
