import { defineSource, type SourceRecord } from '../define-source';
import { addDestinations } from '../transport/add-destinations';
import { classifyStation } from '../transport/classify-station';
import { joinStations } from '../transport/join-stations';
import { readRoutes } from '../transport/read-routes';
import type { Station, StationWithDestinations } from '../transport/types';
import { osmAltNames } from './osm-alt-names';
import { commonAttributes, type OsmPlace, type Tags } from './osm-records';
import { coords, ghanaPostGps, type OverpassElement, overpassGhana, pickTags } from './overpass';

const STATIONS = `
      nwr["amenity"~"^(bus_station|taxi)$"](area.gh);
      nwr["highway"="bus_stop"]["name"~"station|lorry park|terminal",i](area.gh);
      nwr["name"~"lorry (station|park|terminal)|tro.?tro|car station|transport yard|bus (station|terminal)",i](area.gh);
    `;

const ROUTES = `relation["type"="route"]["route"="bus"]["network"="trô trô"](area.gh);`;

const ROUTES_AND_STOPS = 'out body; node(r); out body;';

const KEPT_TAGS = ['operator'] as const;

function altNamesOf(tags: Tags, place: OsmPlace): string[] {
  const mappedName = tags.name?.trim();
  const isRenamed = mappedName && mappedName !== place.name;

  return [...(isRenamed ? [mappedName] : []), ...osmAltNames(tags, place)];
}

export function toStation(element: OverpassElement): Station | null {
  const tags = element.tags ?? {};
  const category = classifyStation(tags);
  const location = coords(element);

  return (
    category &&
    location && {
      sourceId: `${element.type}/${element.id}`,
      name: tags.name?.trim() || undefined,
      category,
      location,
      tags,
    }
  );
}

export function toRecord({ sourceId, name, category, location, tags, destinations }: StationWithDestinations): SourceRecord | null {
  if (!name) return null;

  const attributes = { ...pickTags(tags, KEPT_TAGS), ...commonAttributes(tags), ...(destinations.length ? { destinations } : {}) };

  return {
    sourceId,
    name,
    altNames: altNamesOf(tags, { name, category, attributes }),
    category,
    location,
    attributes,
    digitalAddress: ghanaPostGps(tags),
    url: `https://www.openstreetmap.org/${sourceId}`,
    raw: tags,
  };
}

export function buildStations(stations: OverpassElement[], routes: OverpassElement[]): SourceRecord[] {
  const joined = joinStations(stations.map(toStation).filter((station) => station !== null));

  return addDestinations(joined, readRoutes(routes))
    .map(toRecord)
    .filter((record) => record !== null);
}

export default defineSource({
  id: 'osm',
  name: 'osm-transport',
  description: 'Tro-tro and lorry stations with their destinations, taxi ranks and coach terminals in Ghana from OpenStreetMap',
  license: 'ODbL-1.0',
  baseConfidence: 0.5,
  fetch: async () => buildStations(await overpassGhana(STATIONS), await overpassGhana(ROUTES, ROUTES_AND_STOPS)),
});
