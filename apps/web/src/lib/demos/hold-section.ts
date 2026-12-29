const HOLD_FOR_MS = 8000;

const TAKES_OVER = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

const linkedSection = () => (location.hash ? document.getElementById(location.hash.slice(1)) : null);

/**
 * Keeps the section named in the address in view while the demos above it load
 * and push it down. Stops as soon as the visitor scrolls, taps or types.
 */
export function holdLinkedSection(page: HTMLElement) {
  const section = linkedSection();
  if (!section) return;

  const observer = new ResizeObserver(() => section.scrollIntoView({ behavior: 'instant' }));
  const release = new AbortController();

  const stop = () => {
    observer.disconnect();
    release.abort();
  };

  for (const event of TAKES_OVER) addEventListener(event, stop, { passive: true, signal: release.signal });

  observer.observe(page);
  setTimeout(stop, HOLD_FOR_MS);
}
