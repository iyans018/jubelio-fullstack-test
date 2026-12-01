import { z } from 'zod';

export const importRequestSchema = z.object({
  limit: z.coerce.number().int().positive().max(100).default(30),
  skip: z.coerce.number().int().min(0).default(0),
});

export type ImportRequestInput = z.infer<typeof importRequestSchema>;
