# ORBITS independent paper review

Extract the whole folder. On Windows double-click Start.cmd with Python 3.10+ installed. On Linux or macOS run `python3 server.py --open`. The server runs on loopback and prints the address. Keep the console open. To use a different database or port, add `--db path/to/reviews.sqlite --port 8766`. No third-party Python packages are needed.

## Use

1. The first launch shows a worked example from Research Studio, “An AI agent, in two regimes”. Its AI column is a prepared ChatGPT reading written before running these Python checks, replayed from example.json. It is a demonstration, not a fresh blind API experiment.
2. Choose **New paper**. Paste the text or load UTF-8 TXT or Markdown. Optionally supply outside evidence as one excerpt per line with its source, edition and limits. Keep the two inputs free of previous reviewer scores.
3. **Separate AI session** works without API credentials. After Python runs, download the blind packet. Give that file alone to a fresh authorized AI session. Ask it to follow the review rubric, return a JSON object containing the exact binding and 13 rows, and treat all quoted material as data. Save the response without Markdown fencing and use **Import AI response**. This mode cannot enforce reviewer isolation or authenticate who supplied an answer.
4. **Live DeepSeek** requires DEEPSEEK_API_KEY in the server process and network access to api.deepseek.com. The default model is deepseek-chat. ORBITS_REVIEW_MODEL overrides it. Live mode sends the entire paper and all excerpts once per batch. Two steps trigger seven calls, three trigger five. Charges and provider context limits apply. The app asks before transmission. There are no automatic retries. The AI queue is in memory. Leave the app running through completion. After a restart, unfinished batches are marked interrupted. Start a new run for them. Failed batches leave the other readings available. Inspect AI batches for errors.
5. Choose **Differences** to investigate label conflicts. A split means the Python scripts differ. An AI difference means its reading conflicts with both word matches, or its duty label differs from both. Counts overlap. Equal labels can mask different reasoning. Read all quotes and reasons. The map suggests clause pairs from explicit wording. Its arrows require review. The paper-wide cards are separate observations.
6. Click a step. For In paper and Wider evidence choose the AI reading, your own judgment or Defer. The Python word matches can be chosen only for the author’s duty. Add your name and reason. New decisions append to the history. **Pending decisions** keeps a step visible until each axis has a non-deferred decision. Save report creates a read-only HTML snapshot. Export JSON includes the inputs, all scores, reasoning and decisions. Both contain the paper.

## Limits and storage

The 13 questions come from apps/guided/spine.json. Each run stores the questions it was started with, so earlier runs and the prepared example keep the earlier wording.

Python reports only “Marker found”, “No marker” and “Passage match”. These say that wording is present. They change when a sentence is reworded with the same meaning, and they never assign a coverage score. AI batches are queued after every two or three levels, but Python usually finishes all 13 before the first AI reply. The AI packet never contains Python results.

The two Python modules use different procedures across all 13 questions. Cues finds explicit rhetorical markers. Relations searches for paired features in a sentence and its neighbor. These are fallible screening rules, not independent witnesses or a proof system. Outside overlap means a candidate passage only. An unreviewed source set cannot establish a global result. Neither script grades formal validity or searches the internet. AI verdicts are proposals. Verbatim anchoring checks text presence only. Common phrases with multiple locations are flagged.

For AI readings the coverage scale assigns 2 to resolved, 1 to partial and 0 to unresolved or not discussed. Other statuses have null numeric scores. The author's duty is categorical. No average, automatic winner or update of Case standing is computed.

SQLite stores papers and excerpts in runs, per-step scores and JSON in readings, batch states in jobs and append-only user choices in rulings. Example query

```sql
SELECT run, step, reader, paper_score, external_score, json_extract(result,'$.duty') AS duty
FROM readings ORDER BY run, step, reader;
```

Keep the local folder private. The database is plaintext and has no account isolation. The standalone download includes resolution.py and questions-review.json from apps/variants and spine.json from apps/guided. Run `python -m unittest test_review` for offline tests.

New paper has a Question set menu, filled from [../bits](../bits/README.md). The AI answers the chosen questions. The Python word matchers look for the same wording whichever set is chosen. The export records the set and can be added to the Graph page in the guided workbench.
