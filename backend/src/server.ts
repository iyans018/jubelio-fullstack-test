import Fastify from 'fastify';
import cors from '@fastify/cors';
import { config } from './config.js';
import { pgp } from './db.js';
import { registerErrorHandler } from './plugins/error-handler.js';
import adjustmentRoutes from './interfaces/http/adjustments.routes.js';
import importRoutes from './interfaces/http/import.routes.js';
import productRoutes from './interfaces/http/products.routes.js';

const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? 'info',
  },
});

await app.register(cors, { origin: config.corsOrigin });
registerErrorHandler(app);

app.get('/health', async () => ({ status: 'ok' }));

await app.register(productRoutes, { prefix: '/api/products' });
await app.register(adjustmentRoutes, { prefix: '/api/adjustments' });
await app.register(importRoutes, { prefix: '/api/import' });

async function shutdown(signal: string): Promise<void> {
  app.log.info(`${signal} received, shutting down`);
  await app.close();
  pgp.end();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

try {
  await app.listen({ port: config.port, host: config.host });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
