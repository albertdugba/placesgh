import type { Point } from './api';
import { bearing } from './geo';
import { pointAt, type Walk } from './walk';

type Moment = { here: Point; heading: number; share: number; along: number };

type Player = { walk: Walk; onMove: (moment: Moment) => void; onArrive: () => void };

export const WALKABLE_METRES = 3500;
export const LOOK_AHEAD_METRES = 22;
export const APPROACH_MS = 1700;

const MS_PER_METRE = 34;
const TURN_SPEED = 0.06;

const turnBetween = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

const durationFor = ({ metres }: Walk) => Math.min(20_000, Math.max(8000, metres * MS_PER_METRE));

export const firstHeading = (walk: Walk) => bearing(walk.line[0]!, pointAt(walk, LOOK_AHEAD_METRES));

export const roundedMetres = (metres: number) => `${Math.round(metres / 5) * 5} m`;

export const kilometres = (metres: number) => `${(metres / 1000).toFixed(metres < 10_000 ? 1 : 0)} km`;

export const readableDistance = (metres: number) => (metres < 1000 ? roundedMetres(metres) : kilometres(metres));

/** Moves along a walk frame by frame, turning gently. Returns a function that stops it. */
export function playWalk({ walk, onMove, onArrive }: Player) {
  const duration = durationFor(walk);
  const started = performance.now();
  let heading = firstHeading(walk);
  let request = requestAnimationFrame(frame);

  function frame(now: number) {
    const share = Math.min(1, Math.max(0, now - started) / duration);
    const along = share * walk.metres;
    const here = pointAt(walk, along);
    if (share < 0.97) heading += turnBetween(heading, bearing(here, pointAt(walk, along + LOOK_AHEAD_METRES))) * TURN_SPEED;

    onMove({ here, heading, share, along });

    if (share < 1) request = requestAnimationFrame(frame);
    else onArrive();
  }

  return () => cancelAnimationFrame(request);
}
