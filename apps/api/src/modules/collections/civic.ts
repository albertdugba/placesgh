import { defineCollection } from './define';
import { EXAMPLES } from './examples';
import { categoriesOf, describe, listOf } from './params';

const PARK_TYPES = {
  park: 'civic.park',
  playground: 'civic.playground',
} as const;

const PARK_KEYS = Object.keys(PARK_TYPES);

export const libraries = defineCollection({
  path: '/libraries',
  tag: 'Libraries',
  summary: 'Public and academic libraries',
  description: describe(
    'Public, academic and community libraries. `attributes` carry what OpenStreetMap records:',
    '`internet_access` (and `internet_access:fee`), `operator`/`operator:type`, `air_conditioning`,',
    '`access`, `opening_hours`, `wheelchair` — handy for finding a study spot.',
  ),
  base: { category: 'civic.library' },
  example: EXAMPLES.libraries,
});

export const toilets = defineCollection({
  path: '/toilets',
  tag: 'Public toilets',
  summary: 'Public toilets',
  description: describe(
    'Public and paid toilets — the Ghanaian "W.C.". Many have no name, so they are listed as',
    '"Public toilet"; what matters is in `attributes`: `fee`/`charge`, `access`, `toilets:disposal`',
    '(flush, pit latrine…), `changing_table`, `drinking_water`, `wheelchair` and gender (`unisex`,',
    '`male`, `female`). Only what OpenStreetMap records is shown, so detail varies by place.',
  ),
  base: { category: 'civic.toilet' },
  example: EXAMPLES.toilets,
});

export const parks = defineCollection({
  path: '/parks',
  tag: 'Parks and community centres',
  summary: 'Parks, gardens and playgrounds',
  description: describe(
    'Town parks, public and botanical gardens, and playgrounds. School fields are left out, and',
    'national parks and reserves are under `/v1/tourism?type=park`.',
    '',
    'Playgrounds only: `type=playground`.',
  ),
  base: { categories: Object.values(PARK_TYPES) },
  example: EXAMPLES.parks,
  query: {
    type: listOf(PARK_KEYS, 'type')
      .optional()
      .openapi({ description: `One or more of: ${PARK_KEYS.join(', ')}.`, example: 'park' }),
  },
  filters: (query) => categoriesOf(PARK_TYPES, query.type),
});

export const communityCentres = defineCollection({
  path: '/community-centres',
  tag: 'Parks and community centres',
  summary: 'Community and social centres',
  description: describe(
    'Community centres, social centres and parish halls. Conference centres and event venues are',
    'under `/v1/workspaces?type=event_space`.',
  ),
  base: { category: 'civic.community_centre' },
  example: EXAMPLES.communityCentres,
});
