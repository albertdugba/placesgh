import { createRoute } from '@hono/zod-openapi';
import { errorResponses, json } from '../../lib/responses';
import { createRouter } from '../../lib/router';
import { EXAMPLES } from '../collections/examples';
import { ListPlacesQuery, PlaceDetailQuery, PlaceDetailSchema, PlaceIdParam, PlaceListSchema } from './schemas';
import * as service from './service';

const TAGS = ['Search every place'];

const listRoute = createRoute({
  method: 'get',
  path: '/',
  tags: TAGS,
  summary: 'Search across every type',
  description: [
    'Every place in one endpoint. Combine any of:',
    '',
    '- `service=ecg_bill_payment` matches explicit service listings across categories, including bank branches.',
    '- `category=finance.atm`: one category, or a group like `education`',
    '- `near=5.6037,-0.1870&radius=2000`: closest first',
    '- `digital_address=AK-041-1588` matches the address recorded on a place.',
    '- `q=ecobank`: search by name',
    '- `region`, `district`, `locality`, `neighbourhood`: filter by area',
    '',
    'Each type (schools, hospitals, banks, courts…) also has its own endpoint with friendlier filters.',
  ].join('\n'),
  request: { query: ListPlacesQuery },
  responses: {
    200: json(PlaceListSchema, 'Matching places', { data: [EXAMPLES.schools], next_cursor: null }),
    400: errorResponses[400],
  },
});

const getRoute = createRoute({
  method: 'get',
  path: '/{id}',
  tags: TAGS,
  summary: 'One place, by id',
  description: 'One place, including every source its data came from.',
  request: { params: PlaceIdParam, query: PlaceDetailQuery },
  responses: {
    200: json(PlaceDetailSchema, 'The place', { ...EXAMPLES.schools, sources: EXAMPLES.schoolSources }),
    ...errorResponses,
  },
});

export const placesRoutes = createRouter()
  .openapi(listRoute, async (c) => {
    const { category, ...query } = c.req.valid('query');

    return c.json(await service.find(query, { category }), 200);
  })
  .openapi(getRoute, async (c) => {
    const { include_unverified } = c.req.valid('query');

    return c.json(await service.get(c.req.valid('param').id, include_unverified), 200);
  });
