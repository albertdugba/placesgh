import { FIGURES } from '../demos/toilet-signs';
import type { Use } from './toilets';

type Look = { board: string; edge: string; figures: string };

const INK = '#171c19';

const LOOKS: Record<Use, Look> = {
  public: { board: INK, edge: INK, figures: '#fff' },
  customers: { board: '#006b3f', edge: '#006b3f', figures: '#fff' },
  unconfirmed: { board: '#fff', edge: INK, figures: INK },
};

export const PIN_SIZE = { width: 36, height: 48 };

/** The drawing inside a map pin, shared by the map and its key. */
export function pinDrawing(use: Use) {
  const { board, edge, figures } = LOOKS[use];
  const people = FIGURES.replace('<svg ', `<svg x="8" y="9" width="20" height="18.3" color="${figures}" `);

  return `<rect x="16.5" y="34" width="3" height="14" fill="${edge}"/><rect x="1" y="1" width="34" height="34" rx="5" fill="${board}" stroke="${edge}" stroke-width="2"/>${people}`;
}

export const pinSvg = (use: Use) =>
  `<svg viewBox="0 0 ${PIN_SIZE.width} ${PIN_SIZE.height}" aria-hidden="true">${pinDrawing(use)}</svg>`;
