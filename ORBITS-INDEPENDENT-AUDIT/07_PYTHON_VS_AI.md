# Python and AI

| Capability | Status | Finding |
|---|---|---|
| Two Python readers | PARTIAL | Two separate keyword methods run and disagree. Neither reasons. B15, B16. |
| Live AI reader | BLOCKED | DeepSeek code exists. No key and no paid calls. With a stub, wrong bindings and invented quotes were rejected. |
| Shipped AI example | PLACEHOLDER | A prepared reading replayed from example.json. The app says so. |
| Independence of Python and AI | VERIFIED | The AI packet holds the paper, sources and questions only. |
| Staggered start | PARTIAL | B14. |
| Disagreements, separate records, human decisions | VERIFIED | SQLite, append-only rulings, and a reason is required. |
| The six questions at every level | PARTIAL | In-paper, wider evidence, duty, need and quote exist. "What would change the assessment" has no field in dual_review. |
| Overstatement and understatement | PARTIAL | review_loops compares five strengths and keeps "Different relationship" separate. The reviewer enters both strengths. Absent from SPINE, dual_review and the report's inputs. |
| No single confidence number | PARTIAL | Mostly respected. The Research Studio headlines "mean model confidence" as one percentage. |

## What each does

- **Python, Cues:** looks for listed words in single sentences.
- **Python, Relations:** looks for two word patterns in the same or neighboring sentence.
- **AI:** one DeepSeek prompt per batch. It returns labels, a quote and a reason.

## Confirmed with a stub AI

- The AI packet holds the paper, sources, questions and allowed labels, and no Python findings.
- A response for a different paper was rejected, as was an invented quotation.
- Disagreements are stored by level and axis. Rulings need a name and reason, and earlier rulings are kept.

## Inactive, prepared or missing a credential

| Item | State |
|---|---|
| dual_review first screen | Prepared ChatGPT reading, disclosed in the app |
| dual_review live mode | Refuses without DEEPSEEK_API_KEY |
| Research Studio analysis | Fails cleanly: "Set DEEPSEEK_API_KEY on the server before starting analysis." |
| Pipeline step 2, atlas_review --live, jev_review --live | Need keys; not run |
| "Artificial intelligence" in the simulation | A row in a table |

- **B07 (high)** The review tools do not use the locked SPINE questions. `apps/variants/resolution.py:4`
- **B13 (medium)** Interrupted AI jobs stay "running" forever. `apps/dual_review/engine.py:33`
- **B14 (medium)** "Stagger" does not slow Python down. `apps/dual_review/engine.py:178`
- **B15 (high)** The Python readers give nonsense passing labels. `apps/dual_review/cues.py:28`
