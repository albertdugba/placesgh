import type { Place } from '@placesgh/sdk';
import { API_HOST } from '../../config';

export type { Place } from '@placesgh/sdk';

export type Point = { lat: number; lng: number };

export type Page<Item> = { data: Item[]; next_cursor: string | null };

type NamedArea = { id: string; name: string } | null;

export type Where = { region: NamedArea; district: NamedArea; locality: NamedArea; neighbourhood: NamedArea };

export const UNREACHABLE = "Couldn't reach the API. Try again in a moment.";

const answers = new Map<string, Promise<unknown>>();

const LONGEST_WAIT_SECONDS = 20;

const pause = (seconds: number) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

/** Over the rate limit, the API says when the next window opens: wait for it and ask once more. */
async function fetchPatiently(url: string) {
  const response = await fetch(url);
  if (response.status !== 429) return response;

  const seconds = Number(response.headers.get('ratelimit-reset') ?? LONGEST_WAIT_SECONDS);
  if (seconds > LONGEST_WAIT_SECONDS) return response;

  await pause(seconds + 1);

  return fetch(url);
}

async function request(path: string) {
  const response = await fetchPatiently(`${API_HOST}${path}`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  return response.json();
}

/** Remembers each answer for the visit, so going back to a choice costs no request. Failures are forgotten. */
export function getJson<T>(path: string): Promise<T> {
  const known = answers.get(path);
  if (known) return known as Promise<T>;

  const answer = request(path);
  answers.set(path, answer);
  answer.catch(() => answers.delete(path));

  return answer;
}

/** Wraps a request so only the newest call counts: an older one resolves to null, even if it fails. */
export function latestOnly<Input, Result>(run: (input: Input) => Promise<Result>) {
  let newest = 0;

  return async (input: Input): Promise<Result | null> => {
    newest += 1;
    const mine = newest;

    try {
      const result = await run(input);

      return mine === newest ? result : null;
    } catch (error) {
      if (mine !== newest) return null;
      throw error;
    }
  };
}

export const getPlaces = (path: string) => getJson<Page<Place>>(path);

export const parsePoint = (text: string): Point => {
  const [lat, lng] = text.split(',').map(Number);

  return { lat: lat!, lng: lng! };
};

export const pointText = ({ lat, lng }: Point) => `${lat.toFixed(4)},${lng.toFixed(4)}`;

export function currentPosition(): Promise<Point> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }), reject, {
      timeout: 10_000,
    });
  });
}
