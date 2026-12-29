import type { GeoJSONSource, Map as MlMap } from 'maplibre-gl';
import { MAPBOX_TOKEN, type MapLibrary, OPENFREEMAP_STYLES } from '../map';
import type { Point } from './api';
import { one } from './dom';

type City = { gl: MapLibrary; root: HTMLElement; palette: object; center: [number, number]; zoom: number };

export type LineLayer = { id: string; color: string; width: number };

type Route = { map: MlMap; source: string; layers: LineLayer[] };

const WIDE = '(min-width: 901px)';

export const isWide = () => matchMedia(WIDE).matches;

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const lngLat = ({ lat, lng }: Point): [number, number] => [lng, lat];

export async function createCity({ gl, root, palette, center, zoom }: City) {
  const map = new gl.Map({
    container: one(root, '[data-map]'),
    style: MAPBOX_TOKEN ? 'mapbox://styles/mapbox/standard' : OPENFREEMAP_STYLES.light,
    ...(MAPBOX_TOKEN && { config: { basemap: palette } }),
    center,
    zoom,
    pitch: 40,
    attributionControl: { compact: true },
    scrollZoom: false,
    cooperativeGestures: matchMedia('(pointer: coarse)').matches,
  });

  await new Promise<void>((resolve) => {
    map.once('style.load', () => resolve());
  });

  return map;
}

export function addRoute({ map, source, layers }: Route) {
  map.addSource(source, { type: 'geojson', lineMetrics: true, data: { type: 'FeatureCollection', features: [] } });

  for (const { id, color, width } of layers) {
    map.addLayer({
      id,
      type: 'line',
      source,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': color,
        'line-width': width,
        ...(MAPBOX_TOKEN && { 'line-emissive-strength': 1, 'line-occlusion-opacity': 0.45 }),
      },
      ...(MAPBOX_TOKEN && { slot: 'middle' }),
    });
  }
}

export function setRoute(map: MlMap, source: string, line: Point[]) {
  (map.getSource(source) as GeoJSONSource).setData({
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates: line.map(lngLat) },
  });
}

/** Hides part of a route, given as shares of its length. Only Mapbox can do this. */
export function hideRoute({ map, layers }: Pick<Route, 'map' | 'layers'>, hidden: [number, number]) {
  if (!MAPBOX_TOKEN) return;

  for (const { id } of layers) map.setPaintProperty(id, 'line-trim-offset' as never, hidden as never);
}
