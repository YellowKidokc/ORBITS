# Argument analysis

| Capability | Status | Finding |
|---|---|---|
| Argument identification | PARTIAL | review_loops: marked by hand or one per line. dual_review: connector-word pairs only. |
| A 13-level loop per argument, then combined review | PARTIAL | review_loops Detailed mode does this with human answers, and the combined review stays locked until local work is done. The default Run mode examines one level at most. dual_review reads a whole paper as one unit. |
| 7Q forward and reverse | PARTIAL | sevenq.py imports a filled workbook and applies its scores. Synthetic tests pass. The real workbook was not available. |
| BFP-DG atomization | MISSING | Named in documentation only. |
| Toulmin | PLACEHOLDER | Fields exist in the report and viewer. Nothing fills the report fields. |
| ASPIC+ | PLACEHOLDER | Labels in the report. No attack or defeat computation. |
| Carneades | PLACEHOLDER | A text form in variants. Its README says no evaluator is implemented. |
| Witness Logic | PLACEHOLDER | Reference material and prompt guidance. |
| Why-Ladder | PARTIAL | atlas_review.why checks that fields are present, with an exact-string guard. B25. |
| Cross-domain bridge ladder | PARTIAL | A checklist. "x" as the receipt for every test reaches "ready for review". |
| Reverse reconstruction | PARTIAL | Real enumeration of minimal sets, over candidates and coverage supplied by a person. |
| Convergence analysis | MISSING | Independence keys are counted in the pipeline. No convergence test found. |
| Formal verification | PARTIAL | A real truth-table check for up to 12 single-letter propositions, and same-day clock ordering. No ordinary prose. |
| Invariance testing | PARTIAL | argument_lab has hand-built formal variants. Nothing tests a paper's own rewording. B16. |

## What the formal checker does

It is exact inside a narrow grammar: single capital letters with `!` and `->`, or clock times on one day.

| Input | Result | Correct? |
|---|---|---|
| P, P -> Q, so Q | verified | yes |
| P, !Q -> !P, so Q | verified | yes |
| Q, P -> Q, so P | counterexample found | yes |
| P, so P | refused as repetition | yes |
| P and !P, so Q | refused as conflicting | yes |
| Two arguments with conflicting premises | conflict found | yes |
| Two arguments that each assume the other's conclusion | verified | **no, B01** |
| Any ordinary sentence | left open | yes |

A reviewer can mark a gap "Supported" with "x" as evidence. The record labels that as the reviewer's authority. That is honest, but nothing checks it.

- **B01 (critical)** Two arguments that only support each other are certified as jointly valid. `apps/review_loops/engine.js:62`
- **B25 (low)** "God Is" closes a why-question that "God" does not. `pipeline/atlas_review.py:134`
