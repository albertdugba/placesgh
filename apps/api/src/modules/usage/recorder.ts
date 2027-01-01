import { createUsageCounter } from './counter';
import { createEmptySearchCounter } from './empty-searches';
import { addEmptySearches, addSources, addUsage, addVisitors, forgetOldIps, forgetOldSources, forgetOldVisitors } from './repository';
import { createSourceCounter } from './sources';
import { createVisitorCounter } from './visitors';

const SAVE_EVERY_MS = 30_000;
const FORGET_EVERY_MS = 6 * 3_600_000;

const usage = createUsageCounter(addUsage);
const visitors = createVisitorCounter(addVisitors);
const sources = createSourceCounter(addSources);
const emptySearches = createEmptySearchCounter(addEmptySearches);

export const countRequest = usage.record;
export const countVisitor = visitors.record;
export const countSource = sources.record;
export const countEmptySearch = emptySearches.record;

const logFailure = (error: unknown) => console.error('Saving API usage failed; trying again later.', error);

export async function saveUsage() {
  await Promise.all([usage, visitors, sources, emptySearches].map((counter) => counter.flush().catch(logFailure)));
}

const logForgetFailure = (error: unknown) => console.error('Removing old usage details failed; trying again later.', error);

const forgetOldDetails = () => Promise.all([forgetOldIps(), forgetOldVisitors(), forgetOldSources()]).catch(logForgetFailure);

export function startSavingUsage() {
  const saving = setInterval(saveUsage, SAVE_EVERY_MS);
  const forgetting = setInterval(forgetOldDetails, FORGET_EVERY_MS);
  forgetOldDetails();

  return () => {
    clearInterval(saving);
    clearInterval(forgetting);
  };
}
