import type { GeoJSONSource, LngLatBounds, Marker, Map as MlMap } from 'maplibre-gl';
import { loadMapLibrary, MAPBOX_TOKEN, type MapLibrary } from '../map';
import type { Place, Point } from './api';
import type { Campus } from './campuses';
import { addRoute, createCity, hideRoute, lngLat, reducedMotion, setRoute } from './city';
import { all, cloneTemplate, one, whenSeen } from './dom';
import { bearing, pointFrom } from './geo';

type HostelMapOptions = { root: HTMLElement; onHover: (id: string) => void; onSelect: (id: string) => void };

export type HostelMap = {
  showCampus: (campus: Campus) => void;
  showHostels: (hostels: Place[]) => void;
  showRange: (metres: number) => void;
  pick: (id: string | undefined) => void;
  /** Draws the walk from campus to a hostel. An empty line clears it. */
  showWalk: (line: Point[]) => void;
};

type Pin = { hostel: Place; marker: Marker };

type Flight = { center: [number, number]; zoom: number; bearing: number; pitch: number; duration: number };

const CAMPUS_CITY = {
  lightPreset: 'day',
  showPointOfInterestLabels: false,
  showTransitLabels: false,
  showPlaceLabels: true,
  show3dObjects: true,
  show3dTrees: true,
  colorLand: '#f4f5ee',
  colorBuildings: '#ffffff',
  colorGreenspace: '#d3e8d6',
  colorCommercial: '#f4f5ee',
  colorEducation: '#e6f4ea',
  colorIndustrial: '#f4f5ee',
  colorMedical: '#f4f5ee',
  colorWater: '#bcd9de',
  colorRoads: '#cdd6cc',
  colorTrunks: '#aebdb0',
  colorMotorways: '#aebdb0',
  colorPlaceLabels: '#3f5a4b',
  colorRoadLabels: '#56635b',
};

const GHANA: Point[] = [
  { lat: 4.73, lng: -3.26 },
  { lat: 11.18, lng: 1.2 },
];

const ROUTE_LAYERS = [
  { id: 'route-edge', color: '#ffffff', width: 12 },
  { id: 'route', color: '#006b3f', width: 7 },
];

const REGION_FADE = { full: 8, gone: 11.5 };
const LANDED_ZOOM = 11.5;
const CROWD = 40;
const RING_STEPS = 72;
const OVERVIEW = { bearing: -18, pitch: 55 };
const METRES_PER_PIXEL = 78_271.5;
const RING_MARGIN = 1.12;
const WALK_PITCH = 62;
const CLOSEST = 17.3;
const PADDING = { top: 76, right: 44, bottom: 44, left: 44 };
const DURATION = { look: 1100, arrive: 5200, move: 1500, draw: 1300 };

const ringOf = (center: Point, metres: number) =>
  Array.from({ length: RING_STEPS + 1 }, (_, step) => pointFrom(center, (step * 360) / RING_STEPS, metres));

const fadeOut = (opacity: number) =>
  ['interpolate', ['linear'], ['zoom'], REGION_FADE.full, opacity, REGION_FADE.gone, 0] as unknown as number;

const glow = (kind: 'fill' | 'line') => MAPBOX_TOKEN && { [`${kind}-emissive-strength`]: 1 };

/** Turns the site's own drawing of a region back into places on the ground. */
function regionShape(path: SVGPathElement, { minLng, maxLat, scale }: DOMStringMap) {
  const rings = path
    .getAttribute('d')!
    .split('Z')
    .filter((ring) => ring.trim());

  return {
    type: 'Feature' as const,
    properties: { id: path.dataset.region },
    geometry: {
      type: 'MultiPolygon' as const,
      coordinates: rings.map((ring) => {
        const numbers = ring.match(/-?[\d.]+/g)!.map(Number);
        const corners = numbers.flatMap((x, index) =>
          index % 2 ? [] : [[Number(minLng) + x / Number(scale), Number(maxLat) - numbers[index + 1]! / Number(scale)]],
        );

        return [[...corners, corners[0]!]];
      }),
    },
  };
}

function addRegions(map: MlMap, root: HTMLElement) {
  const { dataset } = one<SVGSVGElement>(root, '[data-shapes]');
  const features = all<SVGPathElement>(root, '[data-shapes] [data-region]').map((path) => regionShape(path, dataset));
  const slot = MAPBOX_TOKEN && { slot: 'middle' };

  map.addSource('regions', { type: 'geojson', data: { type: 'FeatureCollection', features } });
  map.addLayer({
    id: 'region',
    type: 'fill',
    source: 'regions',
    paint: { 'fill-color': '#006b3f', 'fill-opacity': fadeOut(0.55), ...glow('fill') },
    ...slot,
  });
  map.addLayer({
    id: 'region-lines',
    type: 'line',
    source: 'regions',
    paint: { 'line-color': '#171c19', 'line-width': 1, 'line-opacity': fadeOut(0.35), ...glow('line') },
    ...slot,
  });
}

function addRing(map: MlMap) {
  const slot = MAPBOX_TOKEN && { slot: 'middle' };

  map.addSource('ring', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'ring-fill',
    type: 'fill',
    source: 'ring',
    paint: { 'fill-color': '#006b3f', 'fill-opacity': 0.1, ...glow('fill') },
    ...slot,
  });
  map.addLayer({
    id: 'ring-line',
    type: 'line',
    source: 'ring',
    paint: { 'line-color': '#006b3f', 'line-width': 3, ...glow('line') },
    ...slot,
  });
}

function drawRing(map: MlMap, ring: Point[]) {
  (map.getSource('ring') as GeoJSONSource).setData({
    type: 'Feature',
    properties: {},
    geometry: { type: 'Polygon', coordinates: [ring.map(lngLat)] },
  });
}

function boundsOf(gl: MapLibrary, points: Point[]): LngLatBounds {
  const bounds = new gl.LngLatBounds(lngLat(points[0]!), lngLat(points[0]!));
  for (const point of points) bounds.extend(lngLat(point));

  return bounds;
}

function drawRoute(map: MlMap) {
  if (reducedMotion()) return hideRoute({ map, layers: ROUTE_LAYERS }, [0, 0]);

  const started = performance.now();

  function frame(now: number) {
    const share = Math.min(1, Math.max(0, now - started) / DURATION.draw);
    hideRoute({ map, layers: ROUTE_LAYERS }, share < 1 ? [share, 1] : [0, 0]);
    if (share < 1) requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

/** The zoom where a circle on the ground just fits across the map. */
const zoomFor = ({ lat }: Point, metres: number, pixels: number) =>
  Math.log2((METRES_PER_PIXEL * Math.cos((lat * Math.PI) / 180) * pixels) / (metres * 2 * RING_MARGIN));

const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

export async function createCampusScene({ root, onHover, onSelect }: HostelMapOptions): Promise<HostelMap> {
  const gl = await loadMapLibrary();
  const map = await createCity({ gl, root, palette: CAMPUS_CITY, center: [-1.03, 7.95], zoom: 5.5 });
  const flag = cloneTemplate(root, '[data-campus-flag]');
  const campusMarker = new gl.Marker({ element: flag, anchor: 'bottom' });
  let campus: Campus;
  let pins: Pin[] = [];
  let hasArrived = false;
  let hasLooked = false;
  let flight = 0;

  const showHeight = () => root.toggleAttribute('data-away', map.getZoom() < LANDED_ZOOM);

  map.on('zoom', showHeight);
  map.addControl(new gl.NavigationControl({ visualizePitch: true }), 'top-right');
  map.fitBounds(boundsOf(gl, GHANA), { padding: 24, duration: 0, pitch: 0 });
  addRegions(map, root);
  addRing(map);
  addRoute({ map, source: 'route', layers: ROUTE_LAYERS });

  /** Holds on Ghana with the region lit up, until the visitor has seen it. */
  async function lookAtGhana() {
    await Promise.all([whenSeen(map.getContainer()), map.once('idle')]);
    await wait(DURATION.look);
    hasLooked = true;
  }

  const looked = lookAtGhana();

  async function fly({ duration, ...camera }: Flight) {
    flight += 1;
    const mine = flight;
    if (!hasLooked) await looked;
    if (mine === flight) map.flyTo({ ...camera, duration: reducedMotion() ? 0 : duration });
  }

  function flyToWalk(line: Point[]) {
    const view = { bearing: bearing(line[0]!, line.at(-1)!), pitch: WALK_PITCH };
    const camera = map.cameraForBounds(boundsOf(gl, line), { ...view, padding: PADDING, maxZoom: CLOSEST } as never)!;

    fly({ center: camera.center as [number, number], zoom: camera.zoom!, ...view, duration: DURATION.move });
  }

  function pinFor(hostel: Place, index: number): Pin {
    const element = cloneTemplate(root, '[data-pin]');
    element.style.setProperty('--order', String(index));
    element.setAttribute('aria-label', hostel.display_name);
    one(element, '[data-pin-name]').textContent = hostel.display_name;
    element.addEventListener('pointerenter', () => onHover(hostel.id));
    element.addEventListener('click', () => onSelect(hostel.id));

    return { hostel, marker: new gl.Marker({ element, anchor: 'bottom' }).setLngLat(lngLat(hostel.location)).addTo(map) };
  }

  return {
    showCampus(next) {
      campus = next;
      hasArrived = false;
      map.setFilter('region', ['==', ['get', 'id'], campus.region]);
      one(flag, '[data-flag-name]').textContent = campus.name;
      one(flag, '[data-flag-region]').textContent = `${one(root, `[data-region="${campus.region}"]`).dataset.name} Region`;
      campusMarker.setLngLat(lngLat(campus)).addTo(map);
    },
    showHostels(hostels) {
      for (const { marker } of pins) marker.remove();
      pins = hostels.map(pinFor);
    },
    showRange(metres) {
      const ring = ringOf(campus, metres);
      drawRing(map, ring);
      for (const { hostel, marker } of pins) marker.getElement().toggleAttribute('data-far', hostel.distance_m! > metres);
      root.toggleAttribute('data-crowded', all(map.getContainer(), '.pin:not([data-far])').length > CROWD);
      fly({
        center: lngLat(campus),
        zoom: zoomFor(campus, metres, map.getContainer().clientWidth),
        ...OVERVIEW,
        duration: hasArrived ? DURATION.move : DURATION.arrive,
      });
      hasArrived = true;
    },
    pick(id) {
      for (const { hostel, marker } of pins) marker.getElement().toggleAttribute('data-picked', hostel.id === id);
    },
    showWalk(line) {
      hideRoute({ map, layers: ROUTE_LAYERS }, [0, 1]);
      setRoute(map, 'route', line);
      if (!line.length) return;

      drawRoute(map);
      flyToWalk(line);
    },
  };
}
