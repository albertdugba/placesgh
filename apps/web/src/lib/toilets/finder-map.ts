import type { GeoJSONSource, Marker, Map as MlMap } from 'maplibre-gl';
import type { Point } from '../demos/api';
import { addRoute, createCity, hideRoute, isWide, lngLat, reducedMotion, setRoute } from '../demos/city';
import { cloneTemplate, one } from '../demos/dom';
import { bearing } from '../demos/geo';
import { drawRoute, OVERVIEW_PITCH, PALE_CITY, ROUTE_LAYERS, STREET_VIEW } from '../demos/toilet-scene';
import type { Walk } from '../demos/walk';
import { loadMapLibrary, MAPBOX_TOKEN, type MapLibrary } from '../map';
import { PIN_SIZE, pinDrawing } from './pins';
import { sheetHeights } from './sheet-size';
import type { Toilet, Use } from './toilets';

type Options = {
  root: HTMLElement;
  toilets: Toilet[];
  onSelect: (id: string) => void;
  onMoveStart: (point: Point) => void;
  onTurn: (bearing: number) => void;
};

type Image = { name: string; svg: string; width: number; height: number };

export type FinderMap = ReturnType<typeof controls>;

const INK = '#171c19';
const PINS = 'toilet-pins';
const GROUPS = 'toilet-groups';
const SHARPNESS = 2;
const MARGIN = 48;
const NAV_HEIGHT = 86;
const PHONE_TOP = 84;
const PIN_ROOM = 105;
const NO_PADDING = { top: 0, right: 0, bottom: 0, left: 0 };
const SPOT_ZOOM = 16;
const CLOSEST_ZOOM = 17.4;
const EASE_MS = 1400;

const GHANA: Point[] = [
  { lat: 4.73, lng: -3.26 },
  { lat: 11.18, lng: 1.2 },
];

const USES: Use[] = ['public', 'customers', 'unconfirmed'];

const IMAGES: Image[] = [
  ...USES.map((use) => ({ name: use, ...PIN_SIZE, svg: pinDrawing(use) })),
  { name: 'group', width: 40, height: 40, svg: `<rect width="40" height="40" rx="6" fill="${INK}"/>` },
];

async function drawImage({ svg, width, height }: Image) {
  const image = new Image(width * SHARPNESS, height * SHARPNESS);
  const size = `width="${width * SHARPNESS}" height="${height * SHARPNESS}" viewBox="0 0 ${width} ${height}"`;
  image.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${size}>${svg}</svg>`)}`;

  await image.decode();

  return image;
}

async function addImages(map: MlMap) {
  for (const image of IMAGES) map.addImage(image.name, await drawImage(image), { pixelRatio: SHARPNESS });
}

const toFeatures = (toilets: Toilet[]) => ({
  type: 'FeatureCollection' as const,
  features: toilets.map((toilet) => ({
    type: 'Feature' as const,
    properties: { id: toilet.id, use: toilet.use },
    geometry: { type: 'Point' as const, coordinates: lngLat(toilet) },
  })),
});

function addToilets(map: MlMap, toilets: Toilet[]) {
  const glow = MAPBOX_TOKEN && { 'icon-emissive-strength': 1, 'text-emissive-strength': 1 };

  map.addSource('toilets', {
    type: 'geojson',
    data: toFeatures(toilets),
    cluster: true,
    clusterRadius: isWide() ? 46 : 32,
    clusterMaxZoom: 14,
  });
  map.addLayer({
    id: PINS,
    type: 'symbol',
    source: 'toilets',
    filter: ['!', ['has', 'point_count']],
    layout: { 'icon-image': ['get', 'use'], 'icon-anchor': 'bottom', 'icon-allow-overlap': true },
    paint: glow as object,
  });
  map.addLayer({
    id: GROUPS,
    type: 'symbol',
    source: 'toilets',
    filter: ['has', 'point_count'],
    layout: {
      'icon-image': 'group',
      'icon-size': ['step', ['get', 'point_count'], 0.8, 10, 1, 60, 1.25],
      'icon-allow-overlap': true,
      'text-field': ['to-string', ['get', 'point_count']],
      'text-font': MAPBOX_TOKEN ? ['DIN Pro Bold', 'Arial Unicode MS Bold'] : ['Noto Sans Bold'],
      'text-size': ['step', ['get', 'point_count'], 15, 10, 17, 60, 21],
      'text-allow-overlap': true,
    },
    paint: { 'text-color': '#fff', ...(glow as object) },
  });
}

/** The part of the map the board leaves uncovered, as space to keep clear on each side. */
function covered(root: HTMLElement) {
  return isWide()
    ? { top: NAV_HEIGHT, right: 0, bottom: 0, left: one(root, '[data-board]').getBoundingClientRect().right }
    : { top: PHONE_TOP, right: 0, bottom: sheetHeights(root).middle, left: 0 };
}

function framed(root: HTMLElement, topRoom = 0) {
  const { top, right, bottom, left } = covered(root);
  const margin = isWide() ? MARGIN : MARGIN / 2;

  return { top: top + margin + topRoom, right: right + margin, bottom: bottom + margin, left: left + margin };
}

function middleOfFree(root: HTMLElement): [number, number] {
  const { top, right, bottom, left } = covered(root);

  return [(left + innerWidth - right) / 2, (top + innerHeight - bottom) / 2];
}

/** Mapbox keeps the last move's padding and adds it to the next fit. This drops it without moving what is on screen. */
function dropPadding(map: MlMap) {
  map.jumpTo({ center: map.unproject([innerWidth / 2, innerHeight / 2]), padding: NO_PADDING });
}

const duration = () => (reducedMotion() ? 0 : EASE_MS);

function boundsOf(gl: MapLibrary, points: Point[]) {
  const bounds = new gl.LngLatBounds(lngLat(points[0]!), lngLat(points[0]!));
  for (const point of points) bounds.extend(lngLat(point));

  return bounds;
}

function listenForTaps(map: MlMap, onSelect: Options['onSelect']) {
  map.on('click', ({ point }) => {
    const [found] = map.queryRenderedFeatures(point, { layers: [PINS, GROUPS] });
    if (!found) return;
    if (found.layer.id === PINS) return onSelect(found.properties.id);

    const { coordinates } = found.geometry as { coordinates: [number, number] };
    map.easeTo({ center: coordinates, zoom: map.getZoom() + 2.5, duration: duration() / 2 });
  });

  for (const layer of [PINS, GROUPS]) {
    map.on('mouseenter', layer, () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', layer, () => {
      map.getCanvas().style.cursor = '';
    });
  }
}

type Parts = { gl: MapLibrary; map: MlMap; root: HTMLElement; walker: Marker; sign: Marker; pin: Marker };

function controls({ gl, map, root, walker, sign, pin }: Parts) {
  const clearRoute = () => {
    setRoute(map, 'route', []);
  };

  function frame(points: Point[]) {
    dropPadding(map);
    map.fitBounds(boundsOf(gl, points), { padding: framed(root), bearing: 0, pitch: 0, maxZoom: SPOT_ZOOM, duration: duration() });
  }

  return {
    frame,
    showGhana: () => frame(GHANA),
    showToilets(toilets: Toilet[]) {
      (map.getSource('toilets') as GeoJSONSource).setData(toFeatures(toilets));
    },
    showStart(point: Point | undefined) {
      if (point) walker.setLngLat(lngLat(point)).setRotation(0).addTo(map);
      else walker.remove();
    },
    select(toilet: Toilet | undefined) {
      clearRoute();
      if (!toilet) return sign.remove();

      one(sign.getElement(), '[data-post-name]').textContent = toilet.area;
      sign.setLngLat(lngLat(toilet)).addTo(map);
    },
    goTo(point: Point) {
      map.easeTo({ center: lngLat(point), zoom: SPOT_ZOOM, pitch: 40, bearing: 0, padding: covered(root), duration: duration() });
    },
    showWalk({ line }: Walk) {
      const heading = bearing(line[0]!, line.at(-1)!);
      dropPadding(map);
      const padding = framed(root, PIN_ROOM);
      const camera = map.cameraForBounds(boundsOf(gl, line), {
        padding,
        bearing: heading,
        pitch: OVERVIEW_PITCH,
        maxZoom: CLOSEST_ZOOM,
      });

      hideRoute({ map, layers: ROUTE_LAYERS }, [0, 1]);
      setRoute(map, 'route', line);
      walker.setLngLat(lngLat(line[0]!)).setRotation(heading).addTo(map);
      map.easeTo({ ...camera, ...(MAPBOX_TOKEN && { padding }), bearing: heading, pitch: OVERVIEW_PITCH, duration: duration() });
      drawRoute(map);
    },
    approach(point: Point, heading: number) {
      map.easeTo({ center: lngLat(point), bearing: heading, ...STREET_VIEW, padding: covered(root), duration: 1600 });
    },
    follow(point: Point, heading: number, share: number) {
      walker.setLngLat(lngLat(point)).setRotation(heading);
      hideRoute({ map, layers: ROUTE_LAYERS }, [0, share]);
      map.jumpTo({ center: lngLat(point), bearing: heading, ...STREET_VIEW, padding: covered(root) });
    },
    startAdding() {
      const spot = map.unproject(middleOfFree(root));
      pin.setLngLat(spot).addTo(map);
    },
    movePin(point: Point) {
      pin.setLngLat(lngLat(point));
    },
    stopAdding: () => pin.remove(),
    pinSpot: (): Point => ({ lat: pin.getLngLat().lat, lng: pin.getLngLat().lng }),
    zoom: () => map.getZoom(),
    onTap(listener: (point: Point) => void) {
      map.on('click', ({ lngLat: { lat, lng } }) => listener({ lat, lng }));
    },
  };
}

export async function createFinderMap({ root, toilets, onSelect, onMoveStart, onTurn }: Options) {
  const gl = await loadMapLibrary();
  const map = await createCity({
    gl,
    root,
    palette: { ...PALE_CITY, showPlaceLabels: true, colorAdminBoundaries: '#b5a593', densityPointOfInterestLabels: 3 },
    center: [-1.02, 7.95],
    zoom: isWide() ? 6.2 : 5.4,
    fullPage: true,
  });
  const walker = new gl.Marker({
    element: cloneTemplate(root, '[data-walker]'),
    draggable: true,
    rotationAlignment: 'map',
    pitchAlignment: 'map',
  });
  const sign = new gl.Marker({ element: cloneTemplate(root, '[data-sign-post]'), anchor: 'bottom' });
  const pin = new gl.Marker({ element: cloneTemplate(root, '[data-new-post]'), anchor: 'bottom', draggable: true });

  await addImages(map);
  addRoute({ map, source: 'route', layers: ROUTE_LAYERS });
  addToilets(map, toilets);
  listenForTaps(map, onSelect);
  map.on('rotate', () => onTurn(map.getBearing()));
  walker.on('dragend', () => onMoveStart({ lat: walker.getLngLat().lat, lng: walker.getLngLat().lng }));

  return controls({ gl, map, root, walker, sign, pin });
}
