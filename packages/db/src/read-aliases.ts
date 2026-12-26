import { readFile } from 'node:fs/promises';

/** Place id → its other names. `name` only helps people reading the file. */
export type Aliases = Record<string, { name: string; aliases: string[] }>;

const PLACE_ID = /^gh_pl_[0-9a-z]{12}$/;

const isName = (value: unknown) => typeof value === 'string' && value.trim() === value && value.length > 1;

function isEntry([id, place]: [string, Partial<Aliases[string]> | null]): boolean {
  return PLACE_ID.test(id) && isName(place?.name) && Array.isArray(place?.aliases) && place.aliases.every(isName);
}

/** Reads the aliases file, and throws naming the first entry that is malformed. */
export async function readAliases(file: string): Promise<Aliases> {
  const aliases: Aliases = JSON.parse(await readFile(file, 'utf8'));
  const malformed = Object.entries(aliases).find((entry) => !isEntry(entry));

  if (malformed) throw new Error(`Malformed entry in the aliases file: ${JSON.stringify(malformed)}`);

  return aliases;
}
