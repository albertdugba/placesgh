import names from '../data/destination-names.json' with { type: 'json' };

const keyOf = (name: string) => name.trim().toLowerCase();

const byAlias = new Map(
  Object.entries(names).flatMap(([name, aliases]) => [name, ...aliases].map((alias) => [keyOf(alias), name] as const)),
);

export const destinationName = (name: string) => byAlias.get(keyOf(name)) ?? name.trim();
