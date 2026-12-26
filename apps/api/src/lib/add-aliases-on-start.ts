import { addAliases } from '@placesgh/db';
import { env } from '../env';

/**
 * Adds new names from data/aliases.json to the production database. The API
 * works without them, so a failure is logged and the start continues.
 */
export async function addAliasesOnStart(aliasesFile: string) {
  if (env.NODE_ENV !== 'production') return;

  try {
    console.log(`Aliases added to ${await addAliases(env.DATABASE_URL, aliasesFile)} places`);
  } catch (error) {
    console.error('Could not add aliases', error);
  }
}
