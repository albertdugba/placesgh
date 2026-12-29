const READING_LINE = '-40% 0px -60% 0px';

function showInAddress(section: Element) {
  const hash = section.id ? `#${section.id}` : '';
  if (hash === location.hash) return;

  history.replaceState(history.state, '', `${location.pathname}${location.search}${hash}`);
}

/**
 * Keeps the address on the section being read, so it can be copied and shared.
 * A section without an id, like the first one, leaves the address plain.
 */
export function followSections(page: HTMLElement) {
  const observer = new IntersectionObserver(
    (entries) => {
      const current = entries.find((entry) => entry.isIntersecting);
      if (current) showInAddress(current.target);
    },
    { rootMargin: READING_LINE },
  );

  for (const section of page.querySelectorAll(':scope > section')) observer.observe(section);
}
