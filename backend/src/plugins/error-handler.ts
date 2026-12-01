import type { FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';

interface PgError {
  code?: string;
  constraint?: string;
  detail?: string;
}

const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';
const PG_CHECK_VIOLATION = '23514';

/**
 * Centralized error shape:
 *   { error: { code, message, details? } }
 *
 * This is registered directly on the root instance (not via `app.register`),
 * otherwise Fastify would scope the handler to a child context and the routes
 * would keep the default serialization.
 */
export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof AppError) {
      return reply
        .status(error.statusCode)
        .send({ error: { code: error.code, message: error.message } });
    }

    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request payload',
          details: error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
      });
    }

    const pgError = error as PgError;

    if (pgError.code === PG_UNIQUE_VIOLATION) {
      return reply.status(409).send({
        error: {
          code: 'DUPLICATE',
          message: `Duplicate value for ${pgError.constraint ?? 'a unique column'}`,
        },
      });
    }

    if (pgError.code === PG_FOREIGN_KEY_VIOLATION) {
      return reply.status(409).send({
        error: {
          code: 'REFERENCE_ERROR',
          message: 'Related record does not exist or is still referenced',
        },
      });
    }

    if (pgError.code === PG_CHECK_VIOLATION) {
      return reply.status(400).send({
        error: {
          code: 'CONSTRAINT_VIOLATION',
          message: `Value violates ${pgError.constraint ?? 'a check constraint'}`,
        },
      });
    }

    const statusCode = error.statusCode ?? 500;
    if (statusCode >= 500) {
      app.log.error(error);
    }

    return reply.status(statusCode).send({
      error: {
        code: statusCode >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR',
        message: statusCode >= 500 ? 'Unexpected server error' : error.message,
      },
    });
  });
}

export default registerErrorHandler;
