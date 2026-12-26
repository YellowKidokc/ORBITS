# JSON, history and storage

| Capability | Status | Finding |
|---|---|---|
| Full revision record (12 properties) | PARTIAL | Before, after, time, field and level are kept. Reason, agent, properties preserved, affected claims and revised assessment are not. |
| JSON between applications | PARTIAL | Only orbits.record.v1 (pipeline and studio) travels. See 08. |
| SQL storage | PARTIAL | dual_review and the Research Studio. Guided has none; review_loops uses browser storage. |

## Which exports open where

| Export from | Kimi report | Run review | Workbench | Record Foundation | review_loops | variants |
|---|---|---|---|---|---|---|
| SPINE review | yes | no | no | no | no | no |
| Simulation | yes | no | no | no | no | no |
| review_loops | **no** | no | no | no | yes | no |
| dual_review | **no** | no | no | no | no | no |
| Report JSON | only inside the report (B09) | no | no | no | no | no |
| Pipeline record | yes, claims as JSON only | yes | yes | yes | no | yes |

dual_review cannot reload its own export. Its record is the SQLite file.

## Invalid input

Malformed JSON, wrong types, 12 answers, reordered levels and empty histories were all refused with clear messages. An unknown direction is accepted silently.

## Data loss

- **B02 (high)** A failed run import still replaces the loaded run. `apps/guided/source.html:1462`
- **B04 (high)** The SPINE editor cannot reopen its own saved work. `apps/guided/app.js:137`
- **B05 (high)** Every keystroke stores the full before and after text. `apps/guided/app.js:127`
- **B13 (medium)** Interrupted AI jobs stay "running" forever. `apps/dual_review/engine.py:33`
- **B19 (medium)** Editing an answer in Report JSON is undetected. `apps/guided/shell.html:456`
- Simulation history is lost on reload.
- review_loops resumes after reload, but keeps only one current review per browser. If storage fails it shows a warning.
