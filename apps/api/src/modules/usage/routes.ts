import { z } from '@hono/zod-openapi';
import { errorBody } from '../../lib/errors';
import { createRouter } from '../../lib/router';
import { requireAdmin } from '../../middleware/require-admin';
import * as service from './service';

const daysSchema = z.coerce.number().pipe(z.union([z.literal(7), z.literal(30), z.literal(90)]));

/** Left out of the public docs: only the owner can call it. */
export const usageRoutes = createRouter();

usageRoutes.get('/', requireAdmin(), async (c) => {
  const days = daysSchema.safeParse(c.req.query('days') ?? 30);
  if (!days.success) return errorBody(c, 400, 'bad_request', 'days: use 7, 30 or 90');

  return c.json(await service.usage(days.data));
});
