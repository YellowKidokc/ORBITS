# ORBITS independent audit: summary

> This summary describes commit 6eb79e1, before repairs. See `18_REPAIR_LOG.md` for what has changed since.

Commit `6eb79e1`. No application code was changed. No paid API calls were made and nothing was deployed.

**Verdict.** ORBITS today is a well-made set of explanatory pages, forms and record-keeping tools. It is not yet one connected system, and it does not analyze a paper's reasoning by itself. The Kimi design is intact. The path from analysis to printed report is broken in the middle.

Defects: 1 critical, 10 high, 10 medium, 5 low. Capabilities: 21 PARTIAL, 9 VERIFIED, 8 PLACEHOLDER, 3 MISSING, 3 BLOCKED, 1 UNTESTED.

## The twelve questions

1. **What works today?** The six pages with audio, the 108-rule lookup, the fixed SPINE form, hand-marked argument review with a locked combined stage, two keyword readers with a SQLite record of disagreements and rulings, a small formal checker, and PDF printing.
2. **What only appears to work?** Permission enforcement, SPINE as an examination, top-down and bottom-up, "Resolved" from the Python readers, the shipped AI comparison (a prepared example), and the report's Toulmin, ASPIC+, change-log and decision sections.
3. **What is missing?** BFP-DG, convergence analysis, dependency reopening in SPINE, and any link from the analysis tools to the report or the Atlas.
4. **What is duplicated?** Three sets of 13 questions, two copies of the workbench, and two copies of the cue and relation readers.
5. **What could be connected easily?** review_loops and dual_review exports into the Kimi report. The 13 labels already match, so each needs one adapter.
6. **What could produce an unjustified conclusion?** B01, where two arguments that lean on each other are certified. Next, B15 and B16, where labels follow words and not meaning.
7. **What could lose data?** Reloading the guided page, since SPINE edits and simulation history exist only in memory. SPINE JSON cannot be reopened for editing (B04). A failed import discards the loaded run (B02).
8. **Can I install it today?** The guided page, yes: open `apps/guided/index.html`. The Python tools ran on Linux and should run on Windows with Python 3.10 or later, but Windows was not tested. review_loops needs `build.py` first (B10).
9. **Can I deploy to Cloudflare today?** The guided page and the review_loops starter page are single static files. The review_loops dry run passed. The Research Studio cannot be deployed there as it stands.
10. **Can I trust a report on a real paper?** No. Trust it as a printed record of what a person typed.
11. **What should be fixed first?** B01, then the data-loss group B02, B04 and B05, then the false report statement B03.
12. **What should be preserved exactly?** The Kimi pages and typography, the SPINE order, God distinct from "God Is", the blind AI packet, append-only rulings, and review_loops stopping at a gap.

## Limits of this audit

- **Not available:** the private lexicon and workbook, the original Atlas HTML, *Two Fathers, One Saturday*, *Tangent 9*, a DeepSeek key, and a Windows machine.
- **Browser:** Chromium only.
- **Kimi has not reviewed the visuals.** The design comparison here is mine.
