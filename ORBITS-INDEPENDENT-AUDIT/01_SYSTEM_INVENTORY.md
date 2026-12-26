# System inventory

The commit changes 94 files: 90 added and 4 modified.

| Component | What it really is | New | Stores data | AI |
|---|---|---|---|---|
| apps/guided | One HTML page: explanations, simulation, SPINE form, report kit | yes | memory only | none |
| apps/review_loops | Human review queue with a small formal checker | yes | browser storage, JSON | none |
| apps/dual_review | Two keyword readers and an optional AI reader | yes | SQLite | DeepSeek, optional |
| apps/variants | Dependency viewer for linked records | yes | browser storage | none |
| apps/argument_lab | Corpus, word registry and local API | yes | files | none |
| apps/atlas-trail | Adds a change log to a private Atlas HTML | yes | browser storage, HTML copy | none |
| pipeline/atlas_review.py, sevenq.py | Command-line audits | yes | JSON | DeepSeek, optional |
| apps/paper-analysis | Research Studio, a four-stage AI report | earlier | SQLite | DeepSeek, required |
| apps/record-foundation | Locked sources and anchors | earlier | browser | none |
| apps/workbench-blue | Original workbench | earlier | memory | none |
| pipeline steps 1 to 3 | Anchors, AI passes, case board | earlier | files | DeepSeek for step 2 |

## Duplication

- The 13 questions exist in `guided/spine.json`, `variants/resolution.py` and `guided/template.json`, each worded differently.
- `cues.py` and `relations.py` exist in both `dual_review` and `argument_lab/checks`.
- `workbench-blue` and `guided/source.html` are two versions of one workbench.
