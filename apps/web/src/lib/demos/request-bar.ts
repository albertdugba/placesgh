import { API_HOST } from '../../config';
import { all, one } from './dom';

type Shown = { paths: string[]; code: string };

const COPIED_FOR_MS = 1400;

const TOKENS = /("(?:[^"\\]|\\.)*"|'[^']*'|\b(?:import|from|const|await|for|of)\b)/;

function tokenNode(text: string): Node {
  if (!TOKENS.test(text)) return document.createTextNode(text);

  const span = document.createElement('span');
  span.className = /^["']/.test(text) ? 'string' : 'keyword';
  span.textContent = text;

  return span;
}

const highlighted = (code: string) => code.split(TOKENS).filter(Boolean).map(tokenNode);

const SETUP = "import { createClient } from '@placesgh/sdk';\n\nconst placesgh = createClient();";

export const sdkCode = (...lines: string[]) => [SETUP, ...lines].join('\n');

export function showRequest(bar: HTMLElement, { paths, code }: Shown) {
  one(bar, '[data-path]').textContent = paths[0]!;
  one(bar, '[data-more]').textContent = paths.length > 1 ? `and ${paths.length - 1} more` : '';
  bar.dataset.curl = paths.map((path) => `curl "${API_HOST}${path}"`).join('\n');
  one(bar, '[data-code]').replaceChildren(...highlighted(code));
}

function copyText(bar: HTMLElement, what: string | undefined) {
  if (what === 'code') return one(bar, '[data-code]').textContent!;

  return bar.dataset.curl!;
}

async function copy(bar: HTMLElement, button: HTMLElement) {
  const label = button.dataset.label!;

  try {
    await navigator.clipboard.writeText(copyText(bar, button.dataset.copy));
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Copy failed';
  }

  setTimeout(() => {
    button.textContent = label;
  }, COPIED_FOR_MS);
}

function toggleCode(bar: HTMLElement, button: HTMLElement) {
  const panel = one(bar, '[data-panel]');
  panel.hidden = !panel.hidden;
  button.setAttribute('aria-expanded', String(!panel.hidden));
  button.textContent = panel.hidden ? 'Show code' : 'Hide code';
}

export function setUpRequestBar(root: HTMLElement) {
  const bar = one(root, '[data-request-bar]');
  const toggle = one(bar, '[data-toggle]');

  toggle.addEventListener('click', () => toggleCode(bar, toggle));
  for (const button of all(bar, '[data-copy]')) button.addEventListener('click', () => copy(bar, button));

  return bar;
}
