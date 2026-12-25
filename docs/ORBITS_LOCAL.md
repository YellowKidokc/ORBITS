# Local development and Cloudflare preparation

## Interchange

A UTF-8 JSON file with `schema` set to `orbits.record.v1` represents one locked source. The paper app stores this in SQLite for finished runs. Its optional `reports` array contains the per-section receipts and readings. The standalone readers can open the file directly through their import controls. Workbench Blue shows proposed claims under Run. Record Foundation reports anchor resolution, keeps the imported fields and appends local reviews on **Export record**. Its original **Export** button saves the whole local session.

| Field | Meaning |
|---|---|
| run_id | Identifier for the run |
| source | Exact text and title |
| reference_points | doc_id, title, first_heading, last_heading, sha256. Headings are [line, raw heading] or null. The hash is lowercase SHA-256 of the UTF-8 text. |
| anchors | One-based line and w, word, prev and next. Empty neighbors mark line boundaries. Markdown headings consume lines but are reference points. |
| rows | Sentence text, id and inclusive [line, word] endpoints from and to. Optional classification carries full axis labels. |
| cases | Section-qualified id, claim, support, tests and standing where available |
| links | Directed from and to, with a full relationship name |
| grades, reviews | Separate support grades and review history. Empty when unavailable. |

Word tokens contain letters, numbers, underscores and straight or curly apostrophes. A shifted word requires a unique same-line match within seven words, including both neighbors. Ambiguous or conflicting probes stay unresolved. A locked text hash authenticates consistency with that digest only. It cannot certify an author's identity, judgments or quotes.

Extracted text is E. The paper app marks generated fields G/proposed by default, including claim status, confidence and links. Only exact continuous quotes qualify as E. A quote match establishes presence in the text. Evaluation stays unchecked. The Python board computes standing from the grades. The studio lacks that grading pass and leaves cases at Asserted. No automatic Verify pass exists.

## Python pipeline

From a private working directory, set `PIPELINE` to the checkout's absolute pipeline directory. Use a fresh document ID per source. The second step sends text to DeepSeek and requires the server-side key.

```sh
python3 "$PIPELINE/step1_anchor.py" paper.md PAPER01
python3 "$PIPELINE/step2_deepseek.py" PAPER01
python3 "$PIPELINE/step3_board.py" PAPER01
```

The locked copy stays under locked/. The JSON record, board and CSV go under out/. Run `python3 pipeline/negtest_standing.py` from the repo root for the offline standing tests. Run `python3 pipeline/test_record.py` for the offline interchange check.

## Cloudflare plan

Deployment requires separate approval. No cloud resources are provisioned by the app.

* Static Pages projects can use apps/record-foundation and apps/workbench-blue as standalone directories. Publish only approved public material. Keep private boards and exports off public Pages.
* For the studio, work in apps/paper-analysis. Build with Node 24 and npm ci followed by npm run build. The Pages configuration in wrangler.toml selects dist/public. The front end expects /api/trpc and /api/log on the same origin.
* Before exposing the API, put authentication and per-user access checks in front of storage and paid calls. Port the Hono handlers to a Worker, swap node:sqlite for Drizzle D1, replace filesystem logging, and isolate Node-specific PDF and URL ingestion. The Node bundle cannot run unchanged on Workers.
* Create a separate ORBITS D1 database. Use db/sqlite/0000_initial.sql as the initial schema for a fresh database. Keep large source text and reports in private R2 and put object references in D1 before storing large documents. The commented bindings show the intended names. No changes to logos-reader are required.
* Store DEEPSEEK_API_KEY as a Worker secret. Use Queues or Workflows for long analyses with durable section checkpoints and duplicate billing protection. Validate with synthetic papers in a private staging environment first.

## Review the inference

Ask what the citation establishes in its own setting. A philosopher's text may directly establish what the philosopher wrote. That same citation might establish only the existence of an argument for a broader claim. Separate those claims and test each against the strongest rival. Keep the foundation and any additional premises explicit.

The Python board now separates the source grade from a review of its relevance. Open **Trace the reasoning** to see the supplied passages, proposed roles, missing premise, rival, discriminating observation and possible downstream effects. A dependency loop triggers a warning. The links never contribute independent evidence. Source keys count distinct normalized labels only.

1. Run step 3. Copy the desired rows of `out/PAPER01_review_template.json` to `out/PAPER01_reviews.json` as a JSON array. Preserve identifying fields and binding. Only edit role, reviewer, date (YYYY-MM-DD), citation and reason. Keep this second file under the reviewer's control.
2. Use Direct for evidence bearing on the proposition at its stated scope. Other roles are Attribution, Premise, Limit, Analogy and Unknown. Include the source location and explain the inference. A proposed role in model output never authorizes a review.
3. Run step 3 again. Only Direct reviews with a resolved claim and support, eligible evidence, full checkability and complete review details count toward Supported. The review binding includes source revision, claim, references, support item and grade. Changes require fresh review. This local mechanism assumes trusted reviewers and does not authenticate their identity or establish truth. Earlier cases can lose Supported until reviewed.

To inspect an older Run 3 ZIP locally, use `python3 pipeline/review_run.py path/to/archive.zip path/to/new-private-folder`. It reads only raw3.json. Open index.html in the output directory. For a reviewed comparison, save selected completed rows from review_template.json in a separate file, then rerun with a new output folder and `--reviews path/to/reviews.json`. The archive analysis is limited to the supplied extracts. Keep both output folders private.

Run `python3 pipeline/test_case_review.py` for the review and dependency tests.

## Optional second opinion with Jev

From the repository root, run an offline inventory first. The input can be a shared record, a Run 3 JSON file or its ZIP.

```sh
python3 pipeline/jev_review.py path/to/archive.zip --case CON.C03
python3 pipeline/jev_review.py path/to/archive.zip
```

Each support item and sourced challenge gets a separate question with the claim and its passages. The final question includes all those items together, proposed shared origins where available and a warning about any potential support loop. It never sees earlier votes. A proposed falsifier without a passage appears only as a hypothetical in the combined question. Missing evidence blocks the corresponding item and combined call. The reviewer judges how far the excerpts warrant the exact claim. YES means sufficient on the supplied material, NO means explicit counterevidence and UNKNOWN means insufficient or ambiguous. These are proposed readings only. No averaging, change in standing or verification occurs.

The experimental OpenRouter adapter targets `typesafe/jev-1.16` via the Decisions API with a three-way choice. DeepSeek receives the same instructions and evidence through chat completions with reasoning disabled. The Jev cache retains choice probabilities for inspection. Confirm current pricing and model compatibility before use. In a network-enabled environment, set OPENROUTER_API_KEY securely. Only use material authorized for transmission to OpenRouter and its model provider. To try a single new request with a public or synthetic record, add `--live --max-calls 1`. The cap counts new requests, not money. There are no automatic retries. Unexpected answer formats stop the run. Exact matching requests reuse responses under out/jev. The console lists each case, part, status and answer. Repeating the offline command shows cached answers without sending any data.

Use `python3 pipeline/review_run.py` as described above to inspect a loop in the case board. Each step shows the proposed link and the reason supplied for its direction. A challenge can prompt a correction but cannot complete a loop of positive support. Verify each direction before treating a loop as circular reasoning.

## Paired comparison

The original Run 3 standings were calculated by code. To measure agreement, collect fresh blinded judgments from both models on identical packets. Use one OpenRouter key for both. Select an available DeepSeek chat model and run the following from the repository root with its full OpenRouter identifier in DEEPSEEK_MODEL.

```sh
python3 pipeline/compare_reviewers.py path/to/archive.zip --peer "$DEEPSEEK_MODEL" --whole-only
```

The default is offline. Add `--live --max-calls 2` for a first pair after checking model availability, compatibility, permissions and prices. The cap applies across both models. Omit `--whole-only` to include individual items. Existing responses in out/jev are reused for identical requests. The command regenerates cases.csv and items.csv in the output directory from available responses, including any previous item results. Use a private output folder. Count agreement and disagreement only among pairs with two decisive answers. Report missing evidence, pending replies, uncertainty and repeated packets separately. No response changes a Case's standing.

## ORBITS atom classifications

The source vocabulary lives in `atoms/out/orbits_atoms.jsonl`. Its E records describe the extracted vocabulary and still require review. The 21 core labels remain separate. A match to a lens sense is a local C suggestion. The match includes the atom ID, full sense name, lens ID, exact matched word or phrase and zero-based Unicode offsets with an exclusive end. Resolve those offsets within the cited sentence or support quote. Catalog IDs appear only for an exact case-insensitive name match indexed under that same sense. Ambiguous matches can point to several senses. Unmatched passages stay unclassified at this layer.

The matcher uses the registry's 66 search patterns with local exclusions in `pipeline/atom_catalog.py`. These exclusions suppress common collisions, including “the Cross” as a regime transition, and skip field headings and Obsidian alias targets. Read the surrounding passage for context, negation and scope. A word match never establishes that a reported action occurred. Suggestions leave the standing, truth checks and blinded reviewer requests unchanged.

* Open a lens in Research Studio to see suggested senses and their questions. Studio exports include graph IDs for the proposed lenses, story states and gates. The five truth kinds remain distinct from the four evaluation checks.
* Run step 3 to include suggestions in the Python board and JSON record. The Run 3 archive command above also creates a filterable index.html. Each matched sentence retains its role as claim, support or challenge. Counts refer to distinct cases per sense.
* After an update to the source JSONL, run `python3 pipeline/atom_catalog.py --write` from the repository root to regenerate the browser index. Run `python3 pipeline/atom_catalog.py` to validate the index and source links. The record carries the vocabulary version and SHA-256 digest. Keep the original registry unchanged when adjusting local exclusions.

## 7Q review

With Python 3 and openpyxl (tested with 3.1.5), fill the live forms in a copy of **7Q Full Method.xlsx**. Keep the original layout and enter literal answers in column C. Run from the repository root.

```sh
python3 pipeline/sevenq.py "7Q Full Method.xlsx" > review.json
python3 pipeline/sevenq.py "filled.xlsx" --record out/PAPER01.orbits.json --case Q01.C1 > reviewed.json
```

Use distinct output files. The optional second command links the review to a chosen Case as a proposal in sevenq_reviews. Check that the answers concern that Case. Keep this JSON separately because existing readers may drop extension fields. Repeating the same workbook digest for the same Case adds no duplicate. The workbook hash identifies the revision and the report retains sheet names and cell addresses.

Q0 is separate from seven completion indicators. A completed step means its workbook fields are present. Compare both directions by question and check any discrepancies manually. The importer handles the template's fixed rows and five forward examples. It does not execute spreadsheet formulas or adapt to edited rules. It uses the live Engine rubric (including its text-presence proxy for predictions), caps logic at one for T, and reports reverse T separately because five terms repeat C55. The five evidence gates retain their inputs. The calculator accepts numeric scores or dropdown labels ending in a parenthesized score. Evidence strength, workbook scores and ORBITS standing remain separate. No score verifies a claim.

In the original template, unmerge B10:C10 on 7Q Reverse in a working copy before filling the first falsifier in C10. Use C7 for the reverse posture acknowledgement. The supplied working copy already has C10 available.
