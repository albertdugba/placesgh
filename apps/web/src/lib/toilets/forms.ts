import { all, one } from '../demos/dom';
import type { FinderMap } from './finder-map';
import { type Problem, sendProblem, sendToilet } from './send';

type Sending = { form: HTMLFormElement; status: HTMLElement; send: () => Promise<void>; thanks: string };

type AddOptions = { root: HTMLElement; map: FinderMap; onOpen: () => void; onClose: () => void };

const BUILDING_ZOOM = 16;

const textIn = (form: HTMLFormElement, name: string) => String(new FormData(form).get(name) ?? '').trim();

async function submit({ form, status, send, thanks }: Sending) {
  const button = one<HTMLButtonElement>(form, '[type="submit"]');
  button.disabled = true;
  status.textContent = 'Sending…';

  try {
    await send();
    form.hidden = true;
    status.textContent = thanks;
  } catch (error) {
    status.textContent = `Couldn't send it. ${(error as Error).message}`;
  } finally {
    button.disabled = false;
  }
}

export function setUpReport(root: HTMLElement) {
  const details = one<HTMLDetailsElement>(root, '[data-report]');
  const form = one<HTMLFormElement>(details, 'form');
  const status = one(details, '[data-report-status]');
  let toiletId = '';

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const problem = textIn(form, 'problem') as Problem;
    const note = textIn(form, 'note');

    if (problem === 'other' && !note) {
      status.textContent = 'Tell us what is wrong.';
      return;
    }

    const id = toiletId;
    submit({ form, status, send: () => sendProblem(id, problem, note), thanks: 'Thanks. We check every report by hand.' });
  });

  return {
    reset(id: string) {
      toiletId = id;
      details.open = false;
      form.reset();
      form.hidden = false;
      status.textContent = '';
    },
  };
}

export function setUpAddToilet({ root, map, onOpen, onClose }: AddOptions) {
  const form = one<HTMLFormElement>(root, '[data-add-form]');
  const status = one(root, '[data-add-status]');
  const isAdding = () => root.dataset.view === 'add' && !form.hidden;

  function open() {
    form.reset();
    form.hidden = false;
    status.textContent = '';
    onOpen();
    map.startAdding();
  }

  function close() {
    map.stopAdding();
    onClose();
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (map.zoom() < BUILDING_ZOOM) {
      status.textContent = 'Zoom in and put the pin on the toilet itself.';
      return;
    }

    const toilet = { point: map.pinSpot(), name: textIn(form, 'name'), note: textIn(form, 'note') };
    await submit({ form, status, send: () => sendToilet(toilet), thanks: 'Thanks. We check it, then it goes on the map.' });
  });

  map.onTap((point) => {
    if (isAdding()) map.movePin(point);
  });
  for (const button of all(root, '[data-add-open]')) button.addEventListener('click', open);
  one(root, '[data-add-close]').addEventListener('click', close);
}
