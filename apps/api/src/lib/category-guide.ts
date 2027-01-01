import { categories } from '@placesgh/categories';

const labels: Record<string, string> = {
  utility: 'Utilities and payment points',
  food: 'Food and drink',
  sports: 'Sports and fitness',
  government: 'Government and public offices',
  health: 'Health and blood donation',
  civic: 'Community, water and waste',
  agriculture: 'Agriculture and veterinary care',
};

export function categoryGuide(base: string) {
  const groups = new Map<string, string[]>();
  for (const { id, name } of categories) {
    const prefix = id.split('.')[0]!;

    const rows = groups.get(prefix) ?? [];
    rows.push(`| ${name} | [\`${id}\`](${base}/v1/places?category=${id}) |`);
    groups.set(prefix, rows);
  }

  return Array.from(groups, ([prefix, rows]) => {
    const title = labels[prefix] ?? prefix.charAt(0).toUpperCase() + prefix.slice(1);
    return [
      `## ${title}`,
      '',
      `[Search all ${prefix} places](${base}/v1/places?category=${prefix})`,
      '',
      '| Place type | Try a category |',
      '|---|---|',
      ...rows,
    ].join('\n');
  }).join('\n\n');
}
