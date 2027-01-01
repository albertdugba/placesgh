import { createUsageCounter } from './counter';
import { createEmptySearchCounter } from './empty-searches';
import { addEmptySearches, addUsage, addVisitors, forgetOldIps, forgetOldVisitors } from './repository';
import { createVisitorCounter } from './visitors';

const SAVE_EVERY_MS = 30_000;
const FORGET_EVERY_MS = 6 * 3_600_000;

const usage = createUsageCounter(addUsage);
const visitors = createVisitorCounter(addVisitors);
const emptySearches = createEmptySearchCounter(addEmptySearches);

export const countRequest = usage.record;
export const countVisitor = visitors.record;
export const countEmptySearch = emptySearches.record;

const logFailure = (error: unknown) => console.error('Saving API usage failed; trying again later.', error);

/** A failed save keeps its counts for the next one. */
export async function saveUsage() {
  await Promise.all([usage, visitors, emptySearches].map((counter) => counter.flush().catch(logFailure)));
}

const logForgetFailure = (error: unknown) => console.error('Removing old visitors failed; trying again later.', error);

const forgetVisitors = () => Promise.all([forgetOldIps(), forgetOldVisitors()]).catch(logForgetFailure);

export function startSavingUsage() {
  const saving = setInterval(saveUsage, SAVE_EVERY_MS);
  const forgetting = setInterval(forgetVisitors, FORGET_EVERY_MS);
  forgetVisitors();

  return () => {
    clearInterval(saving);
    clearInterval(forgetting);
  };
}
