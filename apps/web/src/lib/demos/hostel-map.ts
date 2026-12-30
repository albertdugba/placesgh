import { latestOnly, type Place, type Point } from './api';
import type { Campus } from './campuses';
import { all, one } from './dom';
import { offset } from './geo';

export type HostelMapOptions = { root: HTMLElement; onHover: (id: string) => void; onSelect: (id: string) => void };

type Spot = { x: number; y: number };

type Name = { name: string; at: [number, number] };

type Drawing = { grounds: string; water: string; streams: string; roads: string; streets: string; names: Name[] };

type Mark = { element: SVGElement; east: number; south: number };

export type HostelMap = {
  showCampus: (campus: Campus) => void;
  showHostels: (hostels: Place[]) => void;
  showRange: (metres: number) => void;
  pick: (id: string | undefined) => void;
  /** Draws the walk from campus to a hostel. An empty line clears it. */
  showWalk: (line: Point[]) => void;
};

const SVG = 'http://www.w3.org/2000/svg';
const NAME_REACH = 0.8;
const TIP_PADDING = 14;
const CAMPUS_LABEL_REACH = 150;

const drawings = import.meta.glob<Drawing>('../../data/campuses/*.json', { import: 'default' });

const loadDrawing = (id: string) => drawings[`../../data/campuses/${id}.json`]!();

const numberOf = (svg: SVGSVGElement, name: string) => Number(svg.dataset[name]);

const move = (element: SVGElement, { x, y }: Spot) => {
  element.style.transform = `translate(${x}px, ${y}px)`;
};

/** The two points where lines from a spot just touch the circle. */
function touchPoints(from: Spot, center: Spot, radius: number): Spot[] {
  const toSpot = Math.atan2(from.y - center.y, from.x - center.x);
  const spread = Math.acos(radius / Math.hypot(from.x - center.x, from.y - center.y));

  return [toSpot - spread, toSpot + spread].map((angle) => ({
    x: center.x + radius * Math.cos(angle),
    y: center.y + radius * Math.sin(angle),
  }));
}

export function createDrawnMap({ root, onHover, onSelect }: HostelMapOptions): HostelMap {
  const svg = one<SVGSVGElement>(root, '[data-drawn-map]');
  const scene = one<SVGGElement>(svg, '[data-scene]');
  const picked = one<SVGGElement>(svg, '[data-picked-pin]');
  const tip = one<SVGTextElement>(picked, '[data-tip]');
  const center: Spot = { x: numberOf(svg, 'centerX'), y: numberOf(svg, 'centerY') };
  const radius = numberOf(svg, 'radius');
  const latestDrawing = latestOnly(loadDrawing);
  let campus: Campus;
  let range = 1000;
  let pins = new Map<string, { hostel: Place; mark: Mark }>();
  let names: Mark[] = [];

  const spotOf = ({ east, south }: Mark): Spot => ({
    x: center.x + (east * radius) / range,
    y: center.y + (south * radius) / range,
  });

  function onGhana({ lat, lng }: Point): Spot {
    return {
      x: (lng - numberOf(svg, 'minLng')) * numberOf(svg, 'ghanaScale'),
      y: (numberOf(svg, 'maxLat') - lat) * numberOf(svg, 'ghanaScale'),
    };
  }

  function showRegion() {
    const spot = onGhana(campus);
    const beam = [spot, ...touchPoints(spot, center, radius)];

    for (const region of all<SVGPathElement>(svg, '[data-region]')) {
      const active = region.dataset.region === campus.region;
      region.toggleAttribute('data-active', active);
      if (active) one(svg, '[data-region-name]').textContent = region.dataset.name!;
    }
    move(one<SVGElement>(svg, '[data-campus-spot]'), spot);
    one(svg, '[data-beam]').setAttribute('points', beam.map(({ x, y }) => `${x},${y}`).join(' '));
    one(svg, '[data-campus-name]').textContent = campus.name;
  }

  function nameMark({ name, at: [east, south] }: Name): Mark {
    const element = document.createElementNS(SVG, 'text');
    element.textContent = name;

    return { element, east, south };
  }

  function draw(drawing: Drawing | undefined) {
    for (const layer of all<SVGPathElement>(scene, '[data-layer]')) {
      layer.setAttribute('d', (drawing?.[layer.dataset.layer as keyof Drawing] as string | undefined) ?? '');
    }
    names = (drawing?.names ?? []).map(nameMark);
    one(svg, '[data-names]').replaceChildren(...names.map(({ element }) => element));
    place();
  }

  async function showDrawing() {
    draw(undefined);

    try {
      const drawing = await latestDrawing(campus.id);
      if (drawing) draw(drawing);
    } catch {
      draw(undefined);
    }
  }

  function pinFor(hostel: Place): Mark {
    const { east, north } = offset(campus, hostel.location);
    const element = document.createElementNS(SVG, 'g');
    const shape = document.createElementNS(SVG, 'use');
    shape.setAttribute('href', '#hostel-pin');
    element.append(shape);
    element.addEventListener('pointerenter', () => onHover(hostel.id));
    element.addEventListener('click', () => onSelect(hostel.id));

    return { element, east, south: -north };
  }

  function place() {
    scene.style.transform = `translate(${center.x}px, ${center.y}px) scale(${radius / range})`;

    for (const { hostel, mark } of pins.values()) {
      move(mark.element, spotOf(mark));
      mark.element.toggleAttribute('data-far', hostel.distance_m! > range);
    }
    for (const name of names) {
      move(name.element, spotOf(name));
      name.element.toggleAttribute('data-far', Math.hypot(name.east, name.south) > range * NAME_REACH);
    }
  }

  function showTip(name: string, { x }: Spot) {
    tip.textContent = name;
    const { width, y, height } = tip.getBBox();
    const half = width / 2 + TIP_PADDING;
    const shift = Math.min(Math.max(0, half - x), svg.viewBox.baseVal.width - x - half);
    const box = one<SVGRectElement>(picked, '[data-tip-box]');

    tip.setAttribute('x', String(shift));
    box.setAttribute('x', String(shift - half));
    box.setAttribute('width', String(half * 2));
    box.setAttribute('y', String(y - TIP_PADDING / 2));
    box.setAttribute('height', String(height + TIP_PADDING));
  }

  /** Keeps the picked pin and its name off the campus name. */
  function clearCampusName({ x, y }: Spot) {
    const isJustBelow = y > center.y && Math.hypot(x - center.x, y - center.y) < CAMPUS_LABEL_REACH;

    one(svg, '[data-campus-label]').toggleAttribute('data-left', x > center.x);
    picked.toggleAttribute('data-tip-below', isJustBelow);
  }

  return {
    showCampus(next) {
      campus = next;
      showRegion();
      showDrawing();
    },
    showHostels(hostels) {
      const northFirst = hostels.toSorted((first, second) => second.location.lat - first.location.lat);
      pins = new Map(northFirst.map((hostel) => [hostel.id, { hostel, mark: pinFor(hostel) }]));
      one(svg, '[data-pins]').replaceChildren(...[...pins.values()].map(({ mark }) => mark.element));
      place();
    },
    showRange(metres) {
      range = metres;
      one(svg, '[data-range-name]').textContent = `${metres < 1000 ? `${metres} m` : `${metres / 1000} km`} from campus`;
      place();
    },
    pick(id) {
      const pin = id ? pins.get(id) : undefined;
      picked.toggleAttribute('data-shown', !!pin);
      for (const [key, { mark }] of pins) mark.element.toggleAttribute('data-picked', key === id);
      if (!pin) return;

      const spot = spotOf(pin.mark);
      move(picked, spot);
      showTip(pin.hostel.display_name, spot);
      clearCampusName(spot);
    },
    showWalk(line) {
      const corners = line.map((point) => offset(campus, point)).map(({ east, north }) => `${Math.round(east)} ${Math.round(-north)}`);
      one(scene, '[data-walk-line]').setAttribute('d', corners.length ? `M${corners.join('L')}` : '');
    },
  };
}
