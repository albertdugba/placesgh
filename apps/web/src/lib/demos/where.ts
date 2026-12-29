import { getJson, latestOnly, type Point, parsePoint, UNREACHABLE, type Where } from './api';
import { all, one, pressOnly } from './dom';
import { REGION_PATHS, type RegionFacts, regionFacts } from './region-facts';
import { sdkCode, setUpRequestBar, showRequest } from './request-bar';

type Projection = { minLng: number; maxLat: number; scale: number };

const API_LAT = [4.5, 11.5] as const;
const API_LNG = [-3.5, 1.5] as const;

const pathFor = ({ lat, lng }: Point) => `/v1/where?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}`;

const codeFor = ({ lat, lng }: Point) =>
  sdkCode(
    `const area = await placesgh.where(${lat.toFixed(4)}, ${lng.toFixed(4)});`,
    '',
    'const regions = await placesgh.regions();',
    'const region = regions.data.find(({ id }) => id === area.region?.id);',
    '',
    'console.log(area.district?.name, region?.name, region?.capital);',
  );

const readProjection = ({ dataset }: SVGSVGElement): Projection => ({
  minLng: Number(dataset.minLng),
  maxLat: Number(dataset.maxLat),
  scale: Number(dataset.scale),
});

function eventPoint(svg: SVGSVGElement, event: MouseEvent): Point {
  const { minLng, maxLat, scale } = readProjection(svg);
  const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM()!.inverse());

  return { lng: minLng + x / scale, lat: maxLat - y / scale };
}

const between = (value: number, [least, most]: readonly [number, number]) => Math.min(Math.max(value, least), most);

const nearestAllowed = ({ lat, lng }: Point): Point => ({ lat: between(lat, API_LAT), lng: between(lng, API_LNG) });

function movePin(svg: SVGSVGElement, { lat, lng }: Point) {
  const { minLng, maxLat, scale } = readProjection(svg);

  one<SVGGElement>(svg, '[data-pin]').setAttribute('transform', `translate(${(lng - minLng) * scale} ${(maxLat - lat) * scale})`);
}

function markRegion(svg: SVGSVGElement, id: string | undefined) {
  for (const region of all<SVGPathElement>(svg, '[data-region]')) region.toggleAttribute('data-active', region.dataset.region === id);
}

const headline = ({ locality, district }: Where) => locality?.name ?? district?.name ?? 'Not in Ghana';

function showArea(field: HTMLElement, name: string | undefined) {
  field.textContent = name ?? '';
  field.parentElement!.hidden = !name;
}

function showAnswer(root: HTMLElement, where: Where) {
  one(root, '[data-headline]').textContent = headline(where);

  for (const field of all(root, '[data-area]')) showArea(field, where[field.dataset.area as keyof Where]?.name);

  one(root, '[data-details]').hidden = !where.region;
  one(root, '[data-outside]').hidden = !!where.region;
}

function showFacts(root: HTMLElement, facts: RegionFacts | null) {
  one(root, '[data-facts]').hidden = !facts;
  if (!facts) return;

  for (const field of all(root, '[data-fact]')) field.textContent = facts[field.dataset.fact as keyof RegionFacts];
}

async function lookUpArea(path: string) {
  const where = await getJson<Where>(path);

  return { where, facts: await regionFacts(where.region?.id) };
}

export function setUpWhere(root: HTMLElement) {
  const svg = one<SVGSVGElement>(root, '[data-ghana]');
  const cities = all(root, '[data-point]');
  const status = one(root, '[data-status]');
  const bar = setUpRequestBar(root);
  const getArea = latestOnly(lookUpArea);

  async function lookUp(point: Point) {
    movePin(svg, point);
    showRequest(bar, { paths: [pathFor(point), ...REGION_PATHS], code: codeFor(point) });
    status.textContent = '';

    try {
      const area = await getArea(pathFor(point));
      if (!area) return;
      showAnswer(root, area.where);
      showFacts(root, area.facts);
      markRegion(svg, area.where.region?.id);
    } catch {
      status.textContent = UNREACHABLE;
    }
  }

  svg.addEventListener('click', (event) => {
    pressOnly(cities, undefined);
    lookUp(nearestAllowed(eventPoint(svg, event)));
  });

  for (const button of cities) {
    button.addEventListener('click', () => {
      pressOnly(cities, button);
      lookUp(parsePoint(button.dataset.point!));
    });
  }

  lookUp(parsePoint(cities[0]!.dataset.point!));
}
