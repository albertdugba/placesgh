import { all, one } from '../demos/dom';

/** Where the sheet can rest on a phone: mostly map, half and half, or mostly list. */
export type Level = 'low' | 'middle' | 'top';

/** How many pixels of the sheet are on screen at each level. */
export type Heights = Record<Level, number>;

export const PHONE = '(max-width: 900px)';
export const HANDLE_HEIGHT = 24;
export const LEVELS: Level[] = ['low', 'middle', 'top'];

const ROOM_ABOVE = 72;
const LOW_HEIGHT = 150;
const START_SHARE = 0.5;
const SHARE = 0.56;

export const fullHeight = () => innerHeight - ROOM_ABOVE;

function contentHeight(board: HTMLElement) {
  const panel = all(board, '[data-panel]').find(({ hidden }) => !hidden);
  if (!panel) return 0;

  const above = panel.getBoundingClientRect().bottom - board.getBoundingClientRect().top + board.scrollTop;

  return HANDLE_HEIGHT + above + Number.parseFloat(getComputedStyle(board).paddingBottom);
}

/** The sheet never opens further than its content needs, and stays put on a walk so Stop is always in reach. */
export function sheetHeights(root: HTMLElement): Heights {
  const top = Math.round(Math.min(contentHeight(one(root, '[data-board]')), fullHeight()));
  const middle = Math.min(top, Math.round(innerHeight * (root.dataset.view === 'start' ? START_SHARE : SHARE)));
  const low = root.dataset.phase === 'walking' ? middle : Math.min(LOW_HEIGHT, middle);

  return { low, middle, top };
}
