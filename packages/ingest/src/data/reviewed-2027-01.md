# January 2027 place additions

The one-time task `reviewed-places-2027-01` contains 2,118 new listings in all 16 regions.
It excludes three possible duplicates and all previously proposed address corrections.
Each line of the JSONL file contains a stable place ID, source key, attribution, map pin,
digital address, cell centre and bounds. The pin can differ from the centre.

| Source                                                                                                 |  Rows | Attribution and visibility                                                                           |
| ------------------------------------------------------------------------------------------------------ | ----: | ---------------------------------------------------------------------------------------------------- |
| [OpenStreetMap](https://www.openstreetmap.org/copyright)                                               | 1,603 | © OpenStreetMap contributors, ODbL 1.0                                                               |
| [Overture Maps](https://overturemaps.org/)                                                             |   397 | 394 CDLA-Permissive-2.0 and 3 CC0-1.0. Hidden from default search while unverified and Overture-only |
| [National Identification Authority](https://nia.gov.gh/nia-regional-and-operational-district-offices/) |   118 | Publication permission confirmed by the contributor. No standard licence specified                   |

GhanaPostGPS address cells were retrieved via Sperix Labs. The import checks cell containment offline.
All listings retain unverified status. Cell containment does not establish that an office is open or a pin identifies the entrance.

## Preview

With the database URL set and workspace dependencies and categories built, run this from the repository root.

```sh
pnpm --filter @placesgh/ingest exec tsx src/preview-reviewed.ts
```

This uses a read-only transaction and does not create an ingest run. It checks the existing source links,
IDs, digital addresses and nearby places. Check the logged conflict IDs before deploying.

## Deployment

Production startup runs this job once per database via the pending-import runner.
Existing source links are skipped. Conflicts are logged and counted as rejected.
The task writes the remaining new places, source links and area assignments in one transaction.
Readers can continue while writes to the two tables wait. Failed transactions roll back.
A successful run, including one with rejected records, is recorded under
`once:reviewed-places-2027-01` in `ingest_runs`. Resolve rejected records separately.

Back up the database before deployment. Reverting code does not remove published rows.
Use the stable IDs and source keys in this file to review any later rollback against the backup.
