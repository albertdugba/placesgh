import { spawn } from 'node:child_process';
import { constants, setPriority } from 'node:os';
import { env } from '../env';

const MEMORY_LIMIT_MB = 512;

/**
 * Runs the imports this database hasn't had yet (packages/ingest/src/one-time),
 * in a low-priority process of their own, so the API keeps serving and a failed
 * import can't stop it. Returns a function that ends the process.
 */
export function startOneTimeImports(ingestFolder: string): () => void {
  if (env.NODE_ENV !== 'production') return () => {};

  const child = spawn(process.execPath, [`--max-old-space-size=${MEMORY_LIMIT_MB}`, '--import', 'tsx', 'src/one-time/run.ts'], {
    cwd: ingestFolder,
    stdio: 'inherit',
  });

  child.on('spawn', () => child.pid && setPriority(child.pid, constants.priority.PRIORITY_LOW));
  child.on('error', (error) => console.error('Could not start the one-time imports', error));
  child.on('exit', (code) => {
    if (code) console.error('A one-time import failed; it runs again on the next start');
  });

  return () => child.kill();
}
