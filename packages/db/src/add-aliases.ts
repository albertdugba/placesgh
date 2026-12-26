import { sql } from 'drizzle-orm';
import { createDb } from './client';
import { readAliases } from './read-aliases';

const ALIASES_LOCK_ID = 727_002;
const STATEMENT_TIMEOUT_MS = 60_000;

/**
 * Adds the names in data/aliases.json that places don't have yet, and returns
 * how many places changed. It never removes a name, so it is safe to run on
 * every deploy. `updated_at` moves so that synced copies pick the names up.
 */
export async function addAliases(databaseUrl: string, aliasesFile: string): Promise<number> {
  const aliases = JSON.stringify(await readAliases(aliasesFile));
  const { db, close } = createDb(databaseUrl, { max: 1, statementTimeoutMs: STATEMENT_TIMEOUT_MS });

  try {
    return await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(${ALIASES_LOCK_ID})`);

      const changed = await tx.execute(sql`
        UPDATE places SET alt_names = places.alt_names || missing.names, updated_at = now()
        FROM (
          SELECT p.id, array_agg(listed.name ORDER BY listed.position) AS names
          FROM jsonb_each(${aliases}::text::jsonb) AS entry(place_id, place)
          CROSS JOIN jsonb_array_elements_text(entry.place -> 'aliases') WITH ORDINALITY AS listed(name, position)
          JOIN places p ON p.id = entry.place_id
          WHERE lower(listed.name) <> lower(p.name)
            AND NOT EXISTS (SELECT 1 FROM unnest(p.alt_names) AS known WHERE lower(known) = lower(listed.name))
          GROUP BY p.id
        ) AS missing
        WHERE places.id = missing.id
        RETURNING places.id
      `);

      return changed.length;
    });
  } finally {
    await close();
  }
}
