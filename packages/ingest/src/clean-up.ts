import { type Db, type LockableField, mergePlaces, places } from '@placesgh/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import cleanUp from './data/clean-up-2026-12.json' with { type: 'json' };
import type { Task, TaskResult } from './task';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
type Merge = { keep: string; keepName: string; drop: string; dropName: string };
type Named = { id: string; name: string };
type Fix = { status: 'closed' } | { category: string };

/** A record that was renamed, merged or closed since the review no longer matches, so it is left alone. */
async function stillAsReviewed(tx: Tx, reviewed: Named[]): Promise<boolean> {
  const ids = reviewed.map(({ id }) => id);
  const rows = await tx
    .select({ id: places.id, name: places.name })
    .from(places)
    .where(and(inArray(places.id, ids), eq(places.status, 'active')))
    .for('update');
  const names = new Map(rows.map(({ id, name }) => [id, name]));

  return reviewed.every(({ id, name }) => names.get(id) === name);
}

function mergeReviewed(db: Db, merge: Merge): Promise<boolean> {
  return db.transaction(async (tx) => {
    const reviewed = [
      { id: merge.keep, name: merge.keepName },
      { id: merge.drop, name: merge.dropName },
    ];

    if (!(await stillAsReviewed(tx, reviewed))) return false;

    await tx
      .update(places)
      .set({ name: merge.dropName.replace(/\s+/g, ' ') })
      .where(eq(places.id, merge.drop));
    await mergePlaces(tx, merge.keep, merge.drop);

    return true;
  });
}

const fixedField = (fix: Fix): LockableField => ('status' in fix ? 'status' : 'category');

function fixReviewed(db: Db, place: Named, fix: Fix): Promise<boolean> {
  return db.transaction(async (tx) => {
    if (!(await stillAsReviewed(tx, [place]))) return false;

    const field = fixedField(fix);

    await tx
      .update(places)
      .set({
        ...fix,
        updatedAt: new Date(),
        lockedFields: sql`array_append(array_remove(${places.lockedFields}, ${field}), ${field})`,
      })
      .where(eq(places.id, place.id));

    return true;
  });
}

async function countApplied<T>(items: T[], apply: (item: T) => Promise<boolean>): Promise<number> {
  let applied = 0;

  for (const item of items) {
    if (await apply(item)) applied++;
  }

  return applied;
}

async function run(db: Db): Promise<TaskResult> {
  const { merges, closures, recategorised } = cleanUp;
  const merged = await countApplied(merges, (merge) => mergeReviewed(db, merge));
  const closed = await countApplied(closures, (place) => fixReviewed(db, place, { status: 'closed' }));
  const moved = await countApplied(recategorised, ({ category, ...place }) => fixReviewed(db, place, { category }));
  const updated = merged + closed + moved;

  return { merged, closed, moved, updated, skipped: merges.length + closures.length + recategorised.length - updated };
}

export const cleanUpTask: Task = { description: 'Reviewed duplicates, closed banks and wrong kinds (December 2026)', run };
