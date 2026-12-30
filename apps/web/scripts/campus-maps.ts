// Draws the area around each campus in the hostel demo from OpenStreetMap, in
// metres from the campus point. Run after changing campuses.ts:
// pnpm --filter @placesgh/web campuses, or name some: campuses ashesi upsa
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Point } from '../src/lib/demos/api';
import { CAMPUSES, type Campus } from '../src/lib/demos/campuses';
import { offset, pointFrom } from '../src/lib/demos/geo';

type Vertex = [number, number];

type Coordinate = { lat: number; lon: number };

type Element = {
  type: 'node' | 'way' | 'relation';
  tags: Record<string, string>;
  lat?: number;
  lon?: number;
  geometry?: Coordinate[];
  members?: { role: string; geometry?: Coordinate[] }[];
};

const OVERPASS_URL = process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter';

const OUTPUT = join(import.meta.dirname, '../src/data/campuses');

const REACH = 2300;
const DETAIL_METRES = 7;
const NAMES_WITHIN = 1900;
const MOST_TRIES = 8;
const BUSY_WAIT_MS = 8000;

const MAIN_ROADS = /^(motorway|trunk|primary|secondary|tertiary)(_link)?$/;
const STREETS = /^(unclassified|residential|living_street)$/;

function queryFor(campus: Campus) {
  const [south, west] = Object.values(pointFrom(pointFrom(campus, 180, REACH), 270, REACH));
  const [north, east] = Object.values(pointFrom(pointFrom(campus, 0, REACH), 90, REACH));
  const box = `(${[south, west, north, east].map((value) => value!.toFixed(5)).join(',')})`;

  return `[out:json][timeout:60];(
    way["highway"~"${MAIN_ROADS.source}|${STREETS.source}"]${box};
    way["amenity"="university"]${box};
    relation["amenity"="university"]${box};
    way["natural"="water"]${box};
    way["waterway"~"^(river|stream)$"]${box};
    node["place"~"^(suburb|neighbourhood|village|quarter)$"]${box};
  );out tags geom;`;
}

const isBusy = ({ status }: Response) => status === 429 || status === 504;

const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

const ask = (campus: Campus) =>
  fetch(OVERPASS_URL, {
    method: 'POST',
    headers: { 'user-agent': 'open-data-map-build/1.0' },
    body: new URLSearchParams({ data: queryFor(campus) }),
  });

async function fetchElements(campus: Campus): Promise<Element[]> {
  let response = await ask(campus);

  for (let tries = 1; isBusy(response) && tries < MOST_TRIES; tries += 1) {
    await wait(BUSY_WAIT_MS);
    response = await ask(campus);
  }
  if (!response.ok) throw new Error(`Overpass answered ${response.status} for ${campus.name}`);

  return ((await response.json()) as { elements: Element[] }).elements;
}

function toVertex(origin: Point, { lat, lon }: Coordinate): Vertex {
  const { east, north } = offset(origin, { lat, lng: lon });

  return [Math.round(east), Math.round(-north)];
}

function distanceToLine([x, y]: Vertex, [startX, startY]: Vertex, [endX, endY]: Vertex) {
  const length = Math.hypot(endX - startX, endY - startY);
  if (!length) return Math.hypot(x - startX, y - startY);

  return Math.abs((endX - startX) * (startY - y) - (startX - x) * (endY - startY)) / length;
}

/** Douglas-Peucker: drops the points a reader wouldn't miss. */
function simplify(line: Vertex[]): Vertex[] {
  if (line.length < 3) return line;

  const [start, end] = [line[0]!, line.at(-1)!];
  const distances = line.map((vertex) => distanceToLine(vertex, start, end));
  const farthest = Math.max(...distances);
  if (farthest <= DETAIL_METRES) return [start, end];

  const middle = distances.indexOf(farthest);

  return [...simplify(line.slice(0, middle + 1)).slice(0, -1), ...simplify(line.slice(middle))];
}

const toPath = (line: Vertex[]) => `M${line.map((vertex) => vertex.join(' ')).join('L')}`;

const isSame = ([x, y]: Vertex, [otherX, otherY]: Vertex) => x === otherX && y === otherY;

/** Joins the pieces of a boundary end to end into closed rings. */
function joinRings(pieces: Vertex[][]): Vertex[][] {
  const waiting = [...pieces];
  const rings: Vertex[][] = [];

  while (waiting.length) {
    let ring = waiting.shift()!;
    let next = waiting.findIndex((piece) => isSame(piece[0]!, ring.at(-1)!) || isSame(piece.at(-1)!, ring.at(-1)!));

    while (next !== -1) {
      const [piece] = waiting.splice(next, 1);
      ring = [...ring, ...(isSame(piece![0]!, ring.at(-1)!) ? piece! : piece!.toReversed()).slice(1)];
      next = waiting.findIndex((other) => isSame(other[0]!, ring.at(-1)!) || isSame(other.at(-1)!, ring.at(-1)!));
    }
    rings.push(ring);
  }

  return rings;
}

const linesOf = ({ geometry, members }: Element) =>
  members ? members.flatMap(({ role, geometry: part }) => (role === 'outer' && part ? [part] : [])) : [geometry ?? []];

const areaOf = (ring: Vertex[]) =>
  Math.abs(
    ring.reduce((sum, [x, y], index) => sum + x * ring[(index + 1) % ring.length]![1] - ring[(index + 1) % ring.length]![0] * y, 0),
  ) / 2;

function drawingOf(campus: Campus, elements: Element[]) {
  const draw = (wanted: Element[]) => wanted.flatMap(linesOf).map((line) => simplify(line.map((point) => toVertex(campus, point))));
  const ringsOf = (element: Element) => joinRings(linesOf(element).map((line) => line.map((point) => toVertex(campus, point))));
  const tagged = (key: string, value: RegExp) => elements.filter(({ tags }) => value.test(tags[key] ?? ''));
  const grounds = tagged('amenity', /^university$/)
    .flatMap(ringsOf)
    .toSorted((first, second) => areaOf(second) - areaOf(first));

  return {
    grounds: grounds
      .slice(0, 1)
      .map((ring) => `${toPath(simplify(ring.slice(0, -1)))}Z`)
      .join(''),
    water: draw(tagged('natural', /^water$/))
      .map((line) => `${toPath(line)}Z`)
      .join(''),
    streams: draw(tagged('waterway', /./)).map(toPath).join(''),
    roads: draw(tagged('highway', MAIN_ROADS)).map(toPath).join(''),
    streets: draw(tagged('highway', STREETS)).map(toPath).join(''),
    names: tagged('place', /./)
      .filter(({ tags }) => tags.name)
      .map(({ tags, lat, lon }) => ({ name: tags.name!, at: toVertex(campus, { lat: lat!, lon: lon! }) }))
      .filter(({ at }) => Math.hypot(...at) < NAMES_WITHIN),
  };
}

async function save(campus: Campus) {
  const drawing = drawingOf(campus, await fetchElements(campus));
  const text = `${JSON.stringify(drawing)}\n`;
  writeFileSync(join(OUTPUT, `${campus.id}.json`), text);
  console.log(campus.name, `${Math.round(text.length / 1024)} KB`, drawing.grounds ? 'grounds' : 'no grounds', drawing.names);
}

mkdirSync(OUTPUT, { recursive: true });

const wanted = process.argv.slice(2);

for (const campus of CAMPUSES) if (!wanted.length || wanted.includes(campus.id)) await save(campus);
