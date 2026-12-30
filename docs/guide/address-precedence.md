# Address review

This policy applies to digital addresses only. Priority is field verification (100), official (95), a checked coordinate (85), OpenStreetMap (70), community (60), then unknown (0). Scores rank evidence and are not probabilities. A pin does not establish the entrance of a business. Only trusted import code sets the source. Never copy a source rank from a public submission.

## Where to look

| Question                           | Table                   | What it records                                                                       |
| ---------------------------------- | ----------------------- | ------------------------------------------------------------------------------------- |
| Which address does the API return? | `places`                | The current `digital_address`, which can be null.                                     |
| What changed?                      | `place_address_history` | Initial assignments, replacements and changes to confidence or verification time.     |
| What needs a decision?             | `place_address_review`  | A proposed address, the address at review time, the reason and any measured distance. |

For example, if a proposed address is 80 metres from the mapped pin, the importer queues it for review. The current address stays in place. A reviewer can compare the candidate with the entrance and check whether the pin needs correction. When the importer applies the candidate, it clears matching review entries and records the change in history.

Use these read-only queries with a bound place ID to investigate a report.

```sql
SELECT candidate, current_address, reason, distance_m, created_at
FROM place_address_review
WHERE place_id = $1
ORDER BY created_at DESC;

SELECT previous_address, new_address, previous_confidence, confidence, changed_at
FROM place_address_history
WHERE place_id = $1
ORDER BY id DESC;
```

## Preview before migration

From packages/ingest, run `pnpm --silent addresses:preview /private/candidates.json > /private/plan.json`. The command enforces a read-only repeatable-read transaction. It works before migration 0012 and treats existing addresses as unclassified until evidence is recorded. Without a file it checks OSM address tags alone. An explicit candidate takes priority over the default OSM proposal for that place. Keep plans and source files private.

The optional input is a JSON array with one entry per place. Each item needs id, address and source. Use location with lat and lng for a mapped point, verifiedAt for a documented check, distanceM for an additional measured discrepancy, and conflict for unresolved evidence. Use provenanceOnly for an existing exact address supported by an audit log. This cannot fill an empty field or change a different address.

- Locked fields are preserved. A malformed address or unknown incoming source is rejected.
- A valid candidate can fill an empty field. Stronger matching evidence can upgrade metadata.
- A different address requires a known prior source, strictly higher priority and distance evidence within 50 m. Conflicts and larger gaps go to review. Coordinate evidence requires a pin, except for an exact provenance-only match. Scores of 85 or more require a verification timestamp.
- The policy does not elevate the place's own verification level. Address checks and place verification are separate.

## Release and recovery

Back up production and verify the restore in isolation. Review the deployment migration before merging since the hosting service can migrate on deploy. Pause address writes and apply migrations through 0013 before deploying the new importer. Migration 0013 removes the redundant source column from places after checking every score. The audit log retains historical source labels. Keep the SQL score mapping aligned with addressScores when changing priorities. Re-run the preview and inspect the differences. Only after approval, use `pnpm addresses:apply /private/plan.json --apply-reviewed` from packages/ingest. This is an internal operator command. Never pass an untrusted plan. Recheck the original source files before applying.

The command locks affected rows, checks the expected address, priority, location, status and lock state, and recomputes decisions. A mismatch aborts the entire batch. Review items live in place_address_review. Inspect place_address_history ordered by id for old and new addresses, sources, scores and verification times. To recover after commit, compare the current state with the recorded change before preparing a separately reviewed correction or restoring from the private backup. Do not bypass the trigger or run the old direct-write job.

Tests requiring spatial writes use ADDRESS_TEST_DATABASE_URL, a separate temporary PostGIS instance on loopback. Never point this variable at the shared database.

## Importing address cells

Migration 0014 adds two nullable fields to `places`. It clears both if the place pin or digital address changes. Keep the source files private. Run the preview against a database with the migration applied.

```sh
pnpm --filter @placesgh/ingest addresses:cells preview /private/lookups.jsonl
```

Each JSONL record contains the requested `code` and the returned `cell` object. The importer checks the address, postcode, four distinct corners, reported centre and mapped pin. It skips locked addresses, existing geometry and conflicting results. A point outside the cell can indicate a different entrance and needs review.

After reviewing the counts, backing up the target and freezing the input files, use `apply-reviewed` in place of `preview`. This recalculates eligibility against the target database. Re-run the preview afterwards to check for remaining eligible rows. No provider requests are made during import.
