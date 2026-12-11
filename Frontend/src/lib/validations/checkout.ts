import { z } from 'zod';
import { addressSchema } from './address';
export const checkoutSchema = z.object({
  address: addressSchema,
  shippingMethod: z.string().min(1).max(100),
  idempotencyKey: z.uuid(),
});
