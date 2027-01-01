import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { createApp } from './app';
import { env } from './env';
import { closeDb } from './lib/db';
import { migrateOnStart } from './lib/migrate-on-start';
import { redis } from './lib/redis';
import { startOneTimeImports } from './lib/start-one-time-imports';
import { startSweeping } from './modules/review/publish';
import { saveUsage, startSavingUsage } from './modules/usage/recorder';

const pathTo = (path: string) => fileURLToPath(new URL(path, import.meta.url));

await migrateOnStart(pathTo('../../../packages/db/migrations'));

const server = serve({ fetch: createApp().fetch, port: env.PORT }, (info) => {
  console.log(`PlacesGH API on http://localhost:${info.port}  (docs: /docs)`);
});

const stopSweeping = startSweeping();
const stopSavingUsage = startSavingUsage();
const stopImports = startOneTimeImports(pathTo('../../../packages/ingest'));

async function shutDown() {
  stopSweeping();
  stopImports();
  stopSavingUsage();
  await saveUsage();
  await closeDb();
  await redis?.quit().catch(() => {});
  process.exit(0);
}

// Finish in-flight requests before exiting; containers send SIGTERM on deploy.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(shutDown);

    // Idle keep-alive connections would otherwise hold the server open.
    if ('closeIdleConnections' in server) server.closeIdleConnections();
  });
}
