import { formatCount } from '../format';
import { getJson } from './api';

type Region = { id: string; capital: string | null; district_count: number };

type Stats = { by_region: { id: string; places: number }[] };

export type RegionFacts = { capital: string; districts: string; places: string };

export const REGION_PATHS = ['/v1/regions', '/v1/stats'] as const;

async function loadFacts(id: string): Promise<RegionFacts | null> {
  const [regionsPath, statsPath] = REGION_PATHS;
  const [regions, stats] = await Promise.all([getJson<{ data: Region[] }>(regionsPath), getJson<Stats>(statsPath)]);
  const region = regions.data.find((entry) => entry.id === id);
  const places = stats.by_region.find((entry) => entry.id === id)?.places;
  if (!region?.capital || places == null) return null;

  return { capital: region.capital, districts: formatCount(region.district_count), places: formatCount(places) };
}

/** The facts are an extra: without them the demo still answers, so a failure counts as having none. */
export async function regionFacts(id: string | undefined): Promise<RegionFacts | null> {
  if (!id) return null;

  try {
    return await loadFacts(id);
  } catch {
    return null;
  }
}
