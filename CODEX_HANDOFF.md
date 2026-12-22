# Codex handoff: make the three pieces one system

From David (via Claude), 2026-12-22. Push it as far as you can. Claude Opus will review what's missing afterwards.

## The rules that can't be broken (from `docs/standard/04_CORE_STANDARD_v1.md`)
1. **The AI never decides truth.** Classification says which check *applies*. Standing is computed in code from graded support and tests. Only a real verify pass with citations sets supported or contradicted.
2. **Every AI-made grouping or link is `G / proposed`** until a human confirms it. One API call = one mode (Extract / Classify / Generate / Verify).
3. **Anchors never guess.** Locked source (SHA-256) + line + word-on-line + quote (word, prev, next). If the word isn't there: search ±7 words, accept only a unique, context-agreeing match, and log the shift. Otherwise mark it **unresolved**. Never a whole-document first match. Four reference points per document: title (the identifier), doc ID, first heading, last heading.
4. **Kill conditions are stated falsifiers, not refutations.**
5. **Store full label names**; short codes are display only.
6. **No secrets in the repo.** API keys come from the environment (`DEEPSEEK_API_KEY`).

## PRIORITY 0 (David, Dec 22): connect everything to the File Intelligence Hub
The FIS dashboard (Kimi GUI at `http://127.0.0.1:3000`, backed by PostgreSQL `theophysics_corpus`) is what David actually uses. Its knowledge graph is a **September 2026 snapshot**: searching "Suffering" returns **0 entries**, so none of the new work is visible there.
1. Do **task 3 (the shared record format)** first, and **load it into `theophysics_corpus`**: Cases + standing, definitions (246 dossiers + the math/logic split), question records, worldview profiles, evidence reports, Operator Grammar notes. Every record keeps its mode (E/C/G/V) and source path.
2. Make the **Knowledge graph, Definition Atlas, Consilience ledger and Paper Intelligence** pages read those records, so "Suffering" returns the Cases (both sides), the evidence, the definition, the questions and the worldview positions.
3. Quick fix: the **Review queue** shows 7,638 open items, mostly `__pycache__` and other system folders flagged "high risk". Filter system and cache folders out of research review (log them separately), so the queue shows research items only.
4. **Overview redesign (David, Dec 22), top to bottom:**
   1. **Waiting on David:** decisions that stop at him (open rulings, AI proposals waiting to be promoted, unresolved anchors, review-gate items). Each with one-click Approve / Reject / Later.
   2. **New since last visit:** files, notes and papers that came in, new runs, new Cases.
   3. **New and changed terms:** definitions added or edited, and terms found in papers but not yet defined.
   4. **Where the case stands:** Case standing counts (Supported / Argued / Contested …) and what changed.
   5. **Verification queue:** load-bearing claims still not checked against sources.
   6. **Health (small, at the bottom):** sync status, FIS online, file counts. Research review shows research items only; system and cache folders are filtered out.
   (Old note:) David wants the **Overview** page redone. It should show research state (Case standings, verification queue, question coverage, definitions status, latest runs), not file-system plumbing. Wait for his go and his design input.

## Tasks, in order
1. **Paper-analysis app runs locally on DeepSeek.**
   - Replace the Kimi gateway (`apps/paper-analysis/api/ai/ai-client.ts`, `provider.ts`) with `createOpenAICompatible({ baseURL: 'https://api.deepseek.com', apiKey: process.env.DEEPSEEK_API_KEY })`, model `deepseek-chat`.
   - Make it start with `npm install && npm run dev`.
2. **Database: MySQL → SQLite locally**, with Cloudflare D1 as the target (same SQLite dialect; drizzle supports both).
3. **Shared record format.** Define one JSON export: source + reference points + anchors + sentence rows + Cases + links + grades + reviews. Make it the format all three apps produce and read:
   - `pipeline/step3_board.py` can write it;
   - `apps/record-foundation` imports it;
   - `apps/paper-analysis` stores and exports it.
4. **Quote verification.** Every `source_support.quote` the AI returns must be found in the locked text by code. If it isn't found, it's unresolved.
5. **Pipeline coordinates in the record foundation:** replace whole-document word positions with line + word + quote + ±7 (see `docs/notes/record-foundation_build2.md`).
6. **Fixtures become real tests:** keep each fixture's expected reading as an answer key, fill `observed` from a reader run, and report pass / miss / false positive / correct abstention.
7. **Paper-analysis stages:** mark each field E (quoted) or G (model judgment). AI `status` and `confidence` become G proposals. Run per section, not truncated at 120k characters.
8. **Tests:** keep `pipeline/negtest_standing.py`-style attack tests (a fake receipt, a "rumor" as evidence, removed grades) green.

## Hosting on Cloudflare (yes, it fits)
| Piece | Cloudflare service |
|---|---|
| `apps/record-foundation`, `apps/workbench-blue`, Case boards | **Pages** (static) |
| `apps/paper-analysis` front end | **Pages** |
| `apps/paper-analysis` API | **Workers** (port the Node API to Hono or the Workers runtime; `undici` won't run there, use `fetch`) |
| Database | **D1** (SQLite) |
| Source files and exports | **R2** |
| DeepSeek key | Workers **secret** (`wrangler secret put DEEPSEEK_API_KEY`) |
| Long runs (many papers) | **Queues**, or keep heavy batch runs in the local Python pipeline and upload results |
Note: David's account already has a `logos-reader` D1 database with the Bible schema (`word_entity_tags`, `hrid_symlinks`). Papers can live beside it so a paper sentence links to a verse.

## Not in this repo (private data)
Paper texts, locked copies, DeepSeek run outputs and the definitions/axioms workbook stay on David's machine until he decides they can be public. The pipeline regenerates them.

## Done means
- `apps/paper-analysis` runs a DeepSeek analysis of a pasted paper locally, and every quote verifies against the source.
- One exported record opens in the record foundation, with anchors resolving.
- The standing attack tests pass.
- A `wrangler.toml` and deploy notes exist for Pages + Workers + D1. Don't deploy without David's go.
