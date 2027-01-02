import { coords, type OverpassElement } from '../sources/overpass';
import { destinationName } from './destination-name';
import type { Route, Station } from './types';

const WHOLE_MINUTES = /^\d{1,3}$/;

const minutesOf = (value: string | undefined) => (value && WHOLE_MINUTES.test(value) ? Number(value) : undefined);

function toStop(node: OverpassElement): Station | null {
  const location = coords(node);
  const tags = node.tags ?? {};

  return (
    location && {
      sourceId: `node/${node.id}`,
      name: tags.name?.trim(),
      category: 'transport.lorry_station',
      location,
      tags,
    }
  );
}

function firstStop(route: OverpassElement, nodes: Map<number, OverpassElement>): Station | null {
  const member = route.members?.find(({ type, ref }) => type === 'node' && nodes.has(ref));

  return member ? toStop(nodes.get(member.ref)!) : null;
}

function toRoute(element: OverpassElement, nodes: Map<number, OverpassElement>): Route | null {
  const { from, to, ref, travel_time, operator } = element.tags ?? {};
  const start = firstStop(element, nodes);

  if (!from || !to || !start) return null;

  return { from: destinationName(from), to: destinationName(to), ref, minutes: minutesOf(travel_time), operator, start };
}

export function readRoutes(elements: OverpassElement[]): Route[] {
  const nodes = new Map(elements.filter(({ type }) => type === 'node').map((node) => [node.id, node]));
  const relations = elements.filter(({ type }) => type === 'relation');

  return relations.map((relation) => toRoute(relation, nodes)).filter((route) => route !== null);
}
