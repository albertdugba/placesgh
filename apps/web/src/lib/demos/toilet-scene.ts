import type { Marker, Map as MlMap } from 'maplibre-gl';
import { loadMapLibrary, type MapLibrary } from '../map';
import type { Place, Point } from './api';
import { addRoute, createCity, hideRoute, isWide, lngLat, reducedMotion, setRoute } from './city';
import { cloneTemplate, one } from './dom';
import { bearing } from './geo';
import type { Walk } from './walk';

type Options = { root: HTMLElement; onSelect: (index: number) => void; onMove: () => void };

type View = { root: HTMLElement; gl: MapLibrary; map: MlMap; walker: Marker; signs: Marker[] };

export type Scene = {
  showPlaces: (places: Place[]) => void;
  select: (index: number) => void;
  showWalk: (walk: Walk) => void;
  showOnly: (point: Point) => void;
  approach: (point: Point, heading: number) => void;
  follow: (point: Point, heading: number, share: number) => void;
  bearing: () => number;
};

const PALE_CITY = {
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

const ROUTE_LAYERS = [
  { id: 'route-edge', color: '#ffffff', width: 16 },
  { id: 'route', color: '#f2693c', width: 9 },
];

const OVERVIEW_PITCH = 58;
const STREET_VIEW = { zoom: 18.1, pitch: 66 };
const DRAW_MS = 1500;

const PIN_HEIGHT = { wide: 200, narrow: 130 };

const EDGE = 60;

/** The part of the map the headline and the sign leave free. */
function freeSpace(root: HTMLElement) {
  const stage = one(root, '[data-map]').getBoundingClientRect();
  const heading = one(root, '[data-top]').getBoundingClientRect();
  const sign = one(root, '[data-sign]').getBoundingClientRect();
  const top = heading.bottom - stage.top + (isWide() ? PIN_HEIGHT.wide : PIN_HEIGHT.narrow);

  return isWide()
    ? { top, right: Math.max(EDGE, stage.right - heading.right), bottom: EDGE, left: sign.right - stage.left + EDGE }
    : { top, right: EDGE, bottom: stage.bottom - sign.top + 30, left: EDGE };
}

function drawRoute(map: MlMap) {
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

export async function createScene({ root, onSelect, onMove }: Options): Promise<Scene> {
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
      hideRoute({ map, layers: ROUTE_LAYERS }, [0, 1]);
      setRoute(map, 'route', walk.line);
      walker.setLngLat(lngLat(walk.line[0]!)).setRotation(bearing(walk.line[0]!, walk.line[1]!)).addTo(map);
      lookAlong(view, walk);
      drawRoute(map);
    },
    showOnly(point) {
      hideRoute({ map, layers: ROUTE_LAYERS }, [0, 1]);
      walker.setLngLat(lngLat(point)).setRotation(0).addTo(map);
      map.jumpTo({ center: lngLat(point), zoom: 15.5, pitch: OVERVIEW_PITCH, padding: freeSpace(root) });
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
