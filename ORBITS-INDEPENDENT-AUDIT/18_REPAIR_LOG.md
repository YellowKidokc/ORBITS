# Repair log

The audit (files 00 to 16) describes commit 6eb79e1 and has not been rewritten. This file says what changed afterwards. David asked for repairs to begin on 2026-12-26, before the Codex check. Codex should check the audit and these repairs together.

| ID | Status | What changed | Checked by |
|---|---|---|---|
| B01 | Fixed | A joint result passes only if every conclusion still follows without premises borrowed from the other arguments. Reworded circles, such as a contrapositive, are caught. Sound chains still pass. | `review_loops/verify.cjs` |
| B02 | Fixed | A failed import restores the loaded run. The same change is in workbench-blue, not tested in a browser there. | `guided/test_repairs.py` |
| B03 | Fixed | Edits fill the Change log. Rulings and holds fill Decision history. | `test_repairs.py` |
| B04 | Fixed | SPINE and simulation history are kept in the browser. Open saved review loads a file. | `test_repairs.py` |
| B05 | Fixed | One visit to a field is one change. Old keystroke histories are joined and the count is stated. | `test_repairs.py` |
| B06 | Fixed for the one choice in the story | The story and the matrix use one permission lookup. A conditional result can proceed on a stated authority, recorded as unverified. | `test_repairs.py` |
| B07 | Fixed | The review apps load `spine.json`. Earlier wording is kept in `variants/questions-review.json` for records that answered it. | `test_variants.py`, `test_review.py`, `verify.cjs` |
| B08 | Fixed | The report accepts Argument review and Independent review exports. | `test_repairs.py` |
| B09 | Fixed | Import works when the page is opened from disk. | `test_repairs.py` |
| B10 | Fixed | desktop.py serves the starter edition until a build exists. The README gives the build step. | `build.py`, code read |
| B11 | Fixed | The public page's lexicon digest is pinned and changes only when the private registry is present. | `test_wording.py` |
| B12 | Fixed | The build has no fixed paths and reuses the recorded audio. ZIP files need `--packages`. | build run on Linux |
| B13 | Fixed | Work cut off by a restart is marked interrupted (dual_review) or failed (paper-analysis). It is not resumed. | `test_review.py`, `recovery.test.ts` |
| B14 | Described, not changed | The README says that Python usually finishes first and that the AI packet holds no Python results. | none |
| B15, B16 | Labels fixed, method unchanged | Python says only "Marker found", "No marker" or "Passage match", with no score. A person cannot adopt a word match as a finding. Rewording a sentence can still change which words match. | `test_review.py` |
| B17 | Fixed | Blank rows are not counted. Empty lenses, methods not run and missing arguments are listed as open. | `test_repairs.py` |
| B18 | Fixed | Source holds the paper when the record has one, with working source spans. | `test_repairs.py` |
| B19 | Fixed for accidents | Exports carry a fingerprint of all answers as the last Change log line and are checked against the schema. Anyone can recompute it, so this is not proof against tampering. `schema.json` is Kimi's original file, and Kimi's own checker accepts the reports. | `test_repairs.py` |
| B20 | Fixed, coarse | Changing a level sends every later answer back for a recheck. Challenge, Alternative and Interpretation do not reopen each other. A bottom-up draft warns when "God Is" appears early. Links between specific levels are not recorded. | `test_repairs.py` |
| B21 | Fixed | No page requests fonts from the network. | `test_repairs.py` |
| B22 | Fixed at 1280 and 1360 | Slightly tighter tabs at laptop widths. Smaller windows still scroll. Needs Kimi's approval. | `test_repairs.py` |
| B23 | Mostly fixed | No blank pages in 15 sample reports. A few pages still hold only a line or two. The footer names the record type. | PDF inspection |
| B24 | Fixed in Git | `.gitattributes` gives .cmd files Windows line endings. Not run on Windows. | `git archive` |
| B25 | Fixed | Naming God, "God Is" or A0 alone does not close a why-question. | `test_atlas_review.py` |
| B26 | Fixed | Chapter links open their chapter. | `test_repairs.py` |

## Still not built
- Live writing from the review apps to the graph, and any link to the real Consilience Atlas. The bits and the graph themselves are built. See file 17.
- Any automatic reading of prose. A formal check covers short symbolic arguments and clock times. Everything else needs a person or an AI reading.
- ASPIC+, BFP-DG and convergence analysis.

## Not checked
Windows, Firefox, Safari, live AI, the private lexicon, the original Atlas file, *Two Fathers, One Saturday* and *Tangent 9*.

The audit scripts in `test_inputs/scripts` record behavior before these repairs. Some of their expectations no longer apply.
