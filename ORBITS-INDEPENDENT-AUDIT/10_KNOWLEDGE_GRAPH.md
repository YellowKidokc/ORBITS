# Knowledge graph and Atlas

| Capability | Status | Finding |
|---|---|---|
| Cross-domain bridge ladder | PARTIAL | A checklist. "x" as the receipt for every test reaches "ready for review". |
| Reverse reconstruction | PARTIAL | Real enumeration of minimal sets, over candidates and coverage supplied by a person. |
| Consilience Atlas | BLOCKED | The original Atlas HTML is not in the repository, so the trail builder could not run. Its Python audit passes its tests. No ORBITS tool exports to it. |
| Knowledge graph | PARTIAL | variants loads linked records and traces reach and cycles. No live graph database. |

- **variants** loaded a pipeline record with two mutually supporting cases and flagged both as a cycle. That check is what review_loops lacks (B01).
- **atlas-trail** exports a graph of edits, and `atlas_review.py` audits it. Its unit tests pass. The builder and `smoke.py` need the private Atlas file.
- No ORBITS tool writes to the Atlas, and the Atlas does not read ORBITS records.
- `reconstruct` returns UNIQUE from a pool of one candidate. It states "declared candidate pool only", and that limit should always be shown next to the word.
