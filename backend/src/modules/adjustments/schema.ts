import { z } from 'zod';

const qtySchema = z.coerce
  .number()
  .int('qty must be an integer')
  .refine((value) => value !== 0, 'qty cannot be 0 (use a positive or negative number)');

const noteSchema = z.string().trim().max(500).nullish();

export const adjustmentQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  sku: z.string().trim().max(64).optional(),
});

export const adjustmentCreateSchema = z
  .object({
    sku: z.string().trim().min(1, 'sku is required').max(64),
    qty: qtySchema,
    note: noteSchema,
  })
  .strict();

export const adjustmentUpdateSchema = z
  .object({
    qty: qtySchema.optional(),
    note: noteSchema,
  })
  .strict()
  .refine((value) => value.qty !== undefined || value.note !== undefined, {
    message: 'Provide at least one of qty or note',
  });

export type AdjustmentCreateInput = z.infer<typeof adjustmentCreateSchema>;
export type AdjustmentUpdateInput = z.infer<typeof adjustmentUpdateSchema>;
