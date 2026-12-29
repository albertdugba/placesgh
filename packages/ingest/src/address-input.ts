import { z } from 'zod';

export const item = z.strictObject({
  id: z.string().min(1),
  address: z.string(),
  source: z.enum(['community', 'osm', 'coordinate', 'official', 'field_verified']),
  location: z.object({ lat: z.number().min(4.5).max(11.5), lng: z.number().min(-3.5).max(1.5) }).optional(),
  distanceM: z.number().nonnegative().optional(),
  verifiedAt: z.coerce.date().optional(),
  conflict: z.string().optional(),
  provenanceOnly: z.boolean().default(false),
});
