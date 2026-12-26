import { fileURLToPath } from 'node:url';
import { addAliases } from './add-aliases';
import { runMigrations } from './run-migrations';

const pathTo = (path: string) => fileURLToPath(new URL(path, import.meta.url));

await runMigrations(process.env.DATABASE_URL!, pathTo('../migrations'));
console.log('migrations applied');

const updated = await addAliases(process.env.DATABASE_URL!, pathTo('../../../data/aliases.json'));
console.log(`aliases added to ${updated} places`);
