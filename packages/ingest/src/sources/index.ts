import type { Source } from '../define-source';
import community from './community';
import mohHealthFacilities from './moh-health-facilities';
import osmCivic from './osm-civic';
import osmCommunityServices from './osm-community-services';
import osmEducation from './osm-education';
import osmEveryday from './osm-everyday';
import osmFinance from './osm-finance';
import osmFuel from './osm-fuel';
import osmHealth from './osm-health';
import osmLeisure from './osm-leisure';
import osmPublic from './osm-public';
import osmTransport from './osm-transport';
import osmWorkspaces from './osm-workspaces';
import osmWorship from './osm-worship';
import overturePlaces, { overtureWorship } from './overture-places';
import wikidataAttractions from './wikidata-attractions';

export const sources: Source[] = [
  osmFinance,
  osmEducation,
  osmWorship,
  osmHealth,
  osmPublic,
  osmLeisure,
  osmWorkspaces,
  osmFuel,
  osmCivic,
  osmCommunityServices,
  osmEveryday,
  osmTransport,
  overturePlaces,
  overtureWorship,
  mohHealthFacilities,
  wikidataAttractions,
  community,
];
