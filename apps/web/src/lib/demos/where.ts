import { getJson, latestOnly, type Point, parsePoint, UNREACHABLE, type Where } from './api';
import { all, one, pressOnly } from './dom';
import { sdkCode, setUpRequestBar, showRequest } from './request-bar';

type Projection = { minLng: number; maxLat: number; scale: number };

const NOT_FOUND = 'None mapped nearby';

const pathFor = ({ lat, lng }: Point) => `/v1/where?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}`;

const codeFor = ({ lat, lng }: Point) =>
  sdkCode(
    `const area = await placesgh.where(${lat.toFixed(4)}, ${lng.toFixed(4)});`,
    '',
    'console.log(area.locality?.name, area.district?.name, area.region?.name);',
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

function movePin(svg: SVGSVGElement, { lat, lng }: Point) {
  const { minLng, maxLat, scale } = readProjection(svg);

  one<SVGGElement>(svg, '[data-pin]').setAttribute('transform', `translate(${(lng - minLng) * scale} ${(maxLat - lat) * scale})`);
}

function markRegion(svg: SVGSVGElement, id: string | undefined) {
  for (const region of all<SVGPathElement>(svg, '[data-region]')) region.toggleAttribute('data-active', region.dataset.region === id);
}

const headline = ({ locality, district }: Where) => locality?.name ?? district?.name ?? 'Not in Ghana';

function showAnswer(root: HTMLElement, where: Where) {
  one(root, '[data-headline]').textContent = headline(where);

  for (const field of all(root, '[data-area]')) {
    field.textContent = where[field.dataset.area as keyof Where]?.name ?? NOT_FOUND;
  }

  one(root, '[data-details]').hidden = !where.region;
  one(root, '[data-outside]').hidden = !!where.region;
}

export function setUpWhere(root: HTMLElement) {
  const svg = one<SVGSVGElement>(root, '[data-ghana]');
  const cities = all(root, '[data-point]');
  const status = one(root, '[data-status]');
  const bar = setUpRequestBar(root);
  const getWhere = latestOnly((path: string) => getJson<Where>(path));

  async function lookUp(point: Point) {
    movePin(svg, point);
    showRequest(bar, { paths: [pathFor(point)], code: codeFor(point) });
    status.textContent = '';

    try {
      const where = await getWhere(pathFor(point));
      if (!where) return;
      showAnswer(root, where);
      markRegion(svg, where.region?.id);
    } catch {
      status.textContent = UNREACHABLE;
    }
  }

  svg.addEventListener('click', (event) => {
    pressOnly(cities, undefined);
    lookUp(eventPoint(svg, event));
  });

  for (const button of cities) {
    button.addEventListener('click', () => {
      pressOnly(cities, button);
      lookUp(parsePoint(button.dataset.point!));
    });
  }

  lookUp(parsePoint(cities[0]!.dataset.point!));
}
