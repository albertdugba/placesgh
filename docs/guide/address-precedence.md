# Address review

This policy applies to digital addresses only. Priority is field verification (100), official (95), a checked coordinate (85), OpenStreetMap (70), community (60), then unknown (0). Scores rank evidence and are not probabilities. A pin does not establish the entrance of a business. Only trusted import code sets the source. Never copy a source rank from a public submission.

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
