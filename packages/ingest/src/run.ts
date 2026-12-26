// pnpm ingest <task>, or pnpm ingest all
import { createDb } from '@placesgh/db';
import { runTask } from './run-task';
import { IMPORT_STATEMENT_TIMEOUT_MS } from './task';
import { ALL_TASKS, tasks } from './tasks';

function selectTasks(argument: string): string[] {
  if (argument === 'all') return ALL_TASKS;
  if (tasks[argument]) return [argument];
  return [];
}

function printUsage() {
  console.error('Usage: pnpm ingest <task>\n');

  for (const [name, task] of Object.entries(tasks)) {
    console.error(`  ${name.padEnd(14)} ${task.description}`);
  }

  console.error(`  ${'all'.padEnd(14)} Everything, in order`);
}

const selected = selectTasks(process.argv[2] ?? '');

if (!selected.length) {
  printUsage();
  process.exit(1);
}

const { db, close } = createDb(process.env.DATABASE_URL!, {
  max: 4,
  statementTimeoutMs: IMPORT_STATEMENT_TIMEOUT_MS,
});

try {
  for (const taskName of selected) {
    const succeeded = await runTask(db, { recordAs: taskName, task: tasks[taskName]! });

    if (!succeeded) {
      process.exitCode = 1;
      break;
    }
  }
} finally {
  await close();
}
