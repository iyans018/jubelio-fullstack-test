import { z } from 'zod';

export const productCreateSchema = z
  .object({
    sku: z.string().trim().min(1, 'sku is required').max(64),
    title: z.string().trim().min(1, 'title is required').max(200),
    image: z.string().trim().url('image must be a valid URL'),
    price: z.coerce.number().min(0, 'price cannot be negative'),
    description: z.string().trim().max(2000).nullish(),
  })
  .strict();

/**
 * SKU is immutable, so it is not part of the patch schema at all:
 * sending `sku` in a PATCH body is rejected as an unknown key.
 */
export const productUpdateSchema = productCreateSchema
  .omit({ sku: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });

export const productQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().trim().max(120).optional(),
});

export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
