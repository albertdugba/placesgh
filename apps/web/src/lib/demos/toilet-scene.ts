import type { MapMouseEvent, Marker, Map as MlMap } from 'maplibre-gl';
import { loadMapLibrary, MAPBOX_TOKEN, type MapLibrary } from '../map';
import type { Place, Point } from './api';
import { addRoute, createCity, hideRoute, isWide, lngLat, reducedMotion, setRoute } from './city';
import { cloneTemplate, one } from './dom';
import { bearing } from './geo';
import type { Walk } from './walk';

type Options = { root: HTMLElement; onSelect: (index: number) => void; onPick: (point: Point) => void; onMove: () => void };

type View = { root: HTMLElement; gl: MapLibrary; map: MlMap; walker: Marker; signs: Marker[] };

export type Scene = {
  showPlaces: (places: Place[]) => void;
  select: (index: number) => void;
  showWalk: (walk: Walk) => void;
  showOnly: (point: Point) => void;
  showGhana: () => void;
  approach: (point: Point, heading: number) => void;
  follow: (point: Point, heading: number, share: number) => void;
  bearing: () => number;
};

export const PALE_CITY = {
  lightPreset: 'day',
  showPointOfInterestLabels: true,
  densityPointOfInterestLabels: 4,
  showTransitLabels: false,
  showPlaceLabels: false,
  show3dObjects: true,
  show3dTrees: false,
  colorLand: '#efe8e0',
  colorBuildings: '#ffffff',
  colorGreenspace: '#e4e2d3',
  colorCommercial: '#efe8e0',
  colorEducation: '#efe8e0',
  colorIndustrial: '#efe8e0',
  colorMedical: '#efe8e0',
  colorWater: '#c9d3d3',
  colorRoads: '#d6cabd',
  colorTrunks: '#cbbcad',
  colorMotorways: '#cbbcad',
  colorRoadLabels: '#4a4036',
};

export const ROUTE_LAYERS = [
  { id: 'route-edge', color: '#ffffff', width: 16 },
  { id: 'route', color: '#006b3f', width: 9 },
];

export const OVERVIEW_PITCH = 58;
export const STREET_VIEW = { zoom: 18.1, pitch: 66 };
const DRAW_MS = 1500;

const PIN_HEIGHT = { wide: 200, narrow: 130 };

const EDGE = 60;

const GHANA = { west: -3.26, east: 1.2, south: 4.73, north: 11.18 };
const WORLD_PIXELS = 512;
const NO_PADDING = { top: 0, right: 0, bottom: 0, left: 0 };

function freeSpace(root: HTMLElement) {
  const stage = one(root, '[data-map]').getBoundingClientRect();
  const heading = one(root, '[data-top]').getBoundingClientRect();
  const sign = one(root, '[data-sign]').getBoundingClientRect();
  const top = heading.bottom - stage.top + (isWide() ? PIN_HEIGHT.wide : PIN_HEIGHT.narrow);

  return isWide()
    ? { top, right: Math.max(EDGE, stage.right - heading.right), bottom: EDGE, left: sign.right - stage.left + EDGE }
    : { top, right: EDGE, bottom: stage.bottom - sign.top + 30, left: EDGE };
}

function countrySpace(root: HTMLElement) {
  const stage = one(root, '[data-map]').getBoundingClientRect();
  const heading = one(root, '[data-top]').getBoundingClientRect();
  const sign = one(root, '[data-sign]').getBoundingClientRect();
  const bottom = isWide() ? 40 : stage.bottom - sign.top + 20;

  return { top: heading.bottom - stage.top + 30, right: 20, bottom, left: 20 };
}

const mercator = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;

const unmercator = (y: number) => (Math.atan(Math.exp((y * Math.PI) / 180)) * 360) / Math.PI - 90;

function countryView(root: HTMLElement) {
  const { width, height } = one(root, '[data-map]').getBoundingClientRect();
  const { top, right, bottom, left } = countrySpace(root);
  const [south, north] = [mercator(GHANA.south), mercator(GHANA.north)];
  const pixelsPerDegree = Math.min((width - left - right) / (GHANA.east - GHANA.west), (height - top - bottom) / (north - south));

  return {
    center: [(GHANA.west + GHANA.east) / 2, unmercator((south + north) / 2)] as [number, number],
    zoom: Math.log2((pixelsPerDegree * 360) / WORLD_PIXELS),
    offset: [(left - right) / 2, (top - bottom) / 2] as [number, number],
    padding: NO_PADDING,
  };
}

function showTowns(map: MlMap, shown: boolean) {
  if (!MAPBOX_TOKEN) return;

  (map as unknown as { setConfigProperty: (group: string, name: string, value: boolean) => void }).setConfigProperty(
    'basemap',
    'showPlaceLabels',
    shown,
  );
}

const isOnMarker = ({ originalEvent }: MapMouseEvent) => !!(originalEvent.target as Element).closest('.post, .walker');

export function drawRoute(map: MlMap) {
  if (reducedMotion()) return hideRoute({ map, layers: ROUTE_LAYERS }, [0, 0]);

  const started = performance.now();

  function frame(now: number) {
    const share = Math.min(1, Math.max(0, now - started) / DRAW_MS);
    hideRoute({ map, layers: ROUTE_LAYERS }, share < 1 ? [1 - (1 - share) ** 3, 1] : [0, 0]);
    if (share < 1) requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

function lookAlong({ gl, map, root }: View, { line }: Walk) {
  const bounds = new gl.LngLatBounds(lngLat(line[0]!), lngLat(line[0]!));
  for (const point of line) bounds.extend(lngLat(point));

  const heading = bearing(line[0]!, line.at(-1)!);
  const camera = map.cameraForBounds(bounds, { padding: freeSpace(root), bearing: heading, maxZoom: 17.4 });

  map.easeTo({ ...camera, bearing: heading, pitch: OVERVIEW_PITCH, duration: reducedMotion() ? 0 : 2200 });
}

export async function createScene({ root, onSelect, onPick, onMove }: Options): Promise<Scene> {
  const gl = await loadMapLibrary();
  const map = await createCity({ gl, root, palette: PALE_CITY, center: [-0.2075, 5.547], zoom: 14 });
  const walker = new gl.Marker({
    element: cloneTemplate(root, '[data-walker]'),
    rotationAlignment: 'map',
    pitchAlignment: 'map',
  });
  const view: View = { root, gl, map, walker, signs: [] };

  addRoute({ map, source: 'route', layers: ROUTE_LAYERS });
  map.on('move', onMove);
  map.doubleClickZoom.disable();
  map.on('click', (event) => {
    if (!isOnMarker(event)) onPick({ lat: event.lngLat.lat, lng: event.lngLat.lng });
  });

  function placeSign(place: Place, index: number) {
    const element = cloneTemplate(root, '[data-sign-post]');
    element.setAttribute('aria-label', `Go to ${place.display_name}, ${place.address ?? ''}`);
    one(element, '[data-post-name]').textContent = place.display_name;
    element.addEventListener('click', () => onSelect(index));

    return new gl.Marker({ element, anchor: 'bottom' }).setLngLat(lngLat(place.location)).addTo(map);
  }

  return {
    showPlaces(places) {
      for (const sign of view.signs) sign.remove();
      view.signs = places.map(placeSign);
    },
    select(index) {
      view.signs.forEach((sign, position) => {
        sign.getElement().toggleAttribute('data-selected', position === index);
      });
    },
    showWalk(walk) {
      showTowns(map, false);
      hideRoute({ map, layers: ROUTE_LAYERS }, [0, 1]);
      setRoute(map, 'route', walk.line);
      walker.setLngLat(lngLat(walk.line[0]!)).setRotation(bearing(walk.line[0]!, walk.line[1]!)).addTo(map);
      lookAlong(view, walk);
      drawRoute(map);
    },
    showOnly(point) {
      showTowns(map, false);
      hideRoute({ map, layers: ROUTE_LAYERS }, [0, 1]);
      walker.setLngLat(lngLat(point)).setRotation(0).addTo(map);
      map.jumpTo({ center: lngLat(point), zoom: 15.5, pitch: OVERVIEW_PITCH, padding: freeSpace(root) });
    },
    showGhana() {
      for (const sign of view.signs) sign.remove();
      view.signs = [];
      walker.remove();
      hideRoute({ map, layers: ROUTE_LAYERS }, [0, 1]);
      showTowns(map, true);
      map.easeTo({ ...countryView(root), bearing: 0, pitch: 0, duration: reducedMotion() ? 0 : 2200 });
    },
    approach(point, heading) {
      map.easeTo({ center: lngLat(point), bearing: heading, ...STREET_VIEW, padding: freeSpace(root), duration: 1600 });
    },
    follow(point, heading, share) {
      walker.setLngLat(lngLat(point)).setRotation(heading);
      hideRoute({ map, layers: ROUTE_LAYERS }, [0, share]);
      map.jumpTo({ center: lngLat(point), bearing: heading, ...STREET_VIEW, padding: freeSpace(root) });
    },
    bearing: () => map.getBearing(),
  };
}
