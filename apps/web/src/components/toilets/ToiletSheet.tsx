import { Drawer } from '@base-ui/react/drawer';
import { type FocusEvent, useCallback, useEffect, useState, type WheelEvent } from 'react';
import { all, one } from '../../lib/demos/dom';
import { fullHeight, HANDLE_HEIGHT, type Heights, LEVELS, type Level, PHONE, sheetHeights } from '../../lib/toilets/sheet-size';

const findRoot = () => document.querySelector<HTMLElement>('[data-finder]')!;

const levelAt = (heights: Heights, height: Drawer.Root.SnapPoint) => LEVELS.findLast((level) => heights[level] === height) ?? 'middle';

const nextBelow = (heights: Heights, level: Level) => LEVELS.findLast((other) => heights[other] < heights[level]) ?? level;

function useIsPhone() {
  const [isPhone, setIsPhone] = useState(() => matchMedia(PHONE).matches);

  useEffect(() => {
    const query = matchMedia(PHONE);
    const update = () => setIsPhone(query.matches);
    query.addEventListener('change', update);

    return () => query.removeEventListener('change', update);
  }, []);

  return isPhone;
}

/** Follows the finder: new content is measured, and a new view or a walk brings the sheet back to the middle. */
function useSheet(root: HTMLElement) {
  const [heights, setHeights] = useState(() => sheetHeights(root));
  const [level, setLevel] = useState<Level>('middle');

  useEffect(() => {
    const measure = () => setHeights(sheetHeights(root));
    const sizes = new ResizeObserver(measure);
    const views = new MutationObserver(() => {
      measure();
      setLevel('middle');
    });
    for (const panel of all(root, '[data-panel]')) sizes.observe(panel);
    views.observe(root, { attributeFilter: ['data-view', 'data-phase'] });
    addEventListener('resize', measure);

    return () => {
      sizes.disconnect();
      views.disconnect();
      removeEventListener('resize', measure);
    };
  }, [root]);

  useEffect(() => {
    root.style.setProperty('--board-height', `${Math.min(heights[level], heights.middle)}px`);
  }, [root, heights, level]);

  return { heights, level, setLevel };
}

/** Holds the board that is already on the page, so the finder keeps working on the same elements. */
function Sheet({ root }: { root: HTMLElement }) {
  const { heights, level, setLevel } = useSheet(root);
  const isOpenFully = heights[level] === heights.top;

  const holdBoard = useCallback(
    (body: HTMLDivElement) => {
      const board = one(root, '[data-board]');
      body.append(board);

      return () => root.append(board);
    },
    [root],
  );

  function settle(height: Drawer.Root.SnapPoint | null, details: Drawer.Root.SnapPointChangeEventDetails) {
    if (height !== null) return setLevel(levelAt(heights, height));

    details.cancel();
    setLevel(nextBelow(heights, level));
  }

  function toggle() {
    setLevel(isOpenFully && heights.low < heights.top ? 'low' : 'top');
  }

  function revealFocused({ target }: FocusEvent) {
    const isTyping = target.matches('input:not([type="radio"])');
    if (isTyping || target.getBoundingClientRect().bottom > innerHeight) setLevel('top');
  }

  function openOnWheel({ deltaY }: WheelEvent) {
    if (deltaY > 0 && !isOpenFully) setLevel('top');
  }

  return (
    <Drawer.Root
      open
      modal={false}
      disablePointerDismissal
      onOpenChange={(_, details) => details.cancel()}
      snapPoints={[...new Set(LEVELS.map((name) => heights[name]))]}
      snapPoint={heights[level]}
      onSnapPointChange={settle}
    >
      <Drawer.Portal container={root}>
        <Drawer.Viewport className="sheet-space">
          <Drawer.Popup
            className="sheet"
            role="region"
            aria-label="Toilets"
            initialFocus={false}
            data-full={isOpenFully || undefined}
            style={{ height: fullHeight() }}
            onFocus={revealFocused}
            onWheel={openOnWheel}
          >
            {/* biome-ignore lint/a11y: the button beside it does the same for keyboards and screen readers. */}
            <div className="sheet-handle" style={{ height: HANDLE_HEIGHT }} onClick={toggle} />
            <button type="button" className="sheet-toggle" aria-expanded={isOpenFully} onClick={toggle}>
              {isOpenFully ? 'Show more map' : 'Show more list'}
            </button>
            <div className="sheet-body" ref={holdBoard} />
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

/** On phones, turns the finder's board into a sheet that can be dragged. Wider screens keep the board as it is. */
export default function ToiletSheet() {
  return useIsPhone() ? <Sheet root={findRoot()} /> : null;
}
