import { API_URL } from '../../config';
import type { Point } from '../demos/api';

export type Problem = 'closed' | 'not_public' | 'other';

type NewToilet = { point: Point; name: string; note: string };

const rounded = ({ lat, lng }: Point) => ({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });

async function post(path: string, body: object) {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (response.ok) return;

  const { error } = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
  throw new Error(error?.message ?? 'Try again in a moment.');
}

export const sendToilet = ({ point, name, note }: NewToilet) =>
  post('/v1/suggestions', {
    name: name || 'Public toilet',
    category: 'civic.toilet',
    location: rounded(point),
    basis: 'visited',
    ...(note && { note }),
  });

const REPORTS: Record<Problem, (note: string) => object> = {
  closed: (note) => ({ issue: 'closed', ...(note && { note }) }),
  not_public: (note) => ({ issue: 'other', note: `Not open to the public. ${note}`.trim() }),
  other: (note) => ({ issue: 'other', note }),
};

export const sendProblem = (toiletId: string, problem: Problem, note: string) =>
  post(`/v1/places/${toiletId}/reports`, REPORTS[problem](note));
