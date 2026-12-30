export const one = <T extends Element = HTMLElement>(root: ParentNode, selector: string) => root.querySelector<T>(selector)!;

export const all = <T extends Element = HTMLElement>(root: ParentNode, selector: string) => [...root.querySelectorAll<T>(selector)];

export function cloneTemplate(root: ParentNode, selector: string) {
  const template = one<HTMLTemplateElement>(root, selector);

  return template.content.firstElementChild!.cloneNode(true) as HTMLElement;
}

export function whenNear(element: HTMLElement, start: () => void) {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry!.isIntersecting) return;
      observer.disconnect();
      start();
    },
    { rootMargin: '400px' },
  );
  observer.observe(element);
}

/** Resolves once a good part of the element is on screen. */
export function whenSeen(element: HTMLElement) {
  return new Promise<void>((resolve) => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting) return;
        observer.disconnect();
        resolve();
      },
      { threshold: 0.4 },
    );
    observer.observe(element);
  });
}

export function pressOnly(buttons: HTMLElement[], pressed: HTMLElement | undefined) {
  for (const button of buttons) button.setAttribute('aria-pressed', String(button === pressed));
}
