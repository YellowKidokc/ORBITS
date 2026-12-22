---
title: "The Marked Paper"
created: 2026-12-21
source: David (discovery mode), Claude (first draft of the rules)
status: draft. The tag list is open.
---
# The Marked Paper

> **Current classification standard: 04_CORE_STANDARD_v1.md** (five axes, 21 full-name labels). Older axis text below is history.

**Idea (David):** two copies of the same paper. One is what we wrote. The other is the same text with every marking on it: classifications, claims, bridges, terms, all on one page.

## The rules
1. **Before a sentence: stack as many tags as you want.**
   `@claim @bridge @χ:G @mode:EXTRACT` The fine-tuned constants point to a Mind.
2. **Inside a sentence: at most ONE tag per word.** A sentence can have 20 tagged words, but never two tags on the same word.
   The fine-tuned{@term} constants{@fact} point to a Mind{@χ:G}.
3. **Every sentence has an address**, like Bible verses: `paragraph:sentence` → **12:3**. A word is `12:3.7` (the 7th word).
   So "claim 12:3" always means the same sentence in both copies.
4. **Colors on screen, one color per tag family** (claims red, terms blue, χ gold, bridges green, AI-generated grey). The plain text stays plain text; color is only how it's shown.

## Keep the two copies from drifting
Write only the **marked** copy. The clean copy is **generated** by stripping the tags, so the two can never disagree. Addresses come from the marked copy, so they stay stable.

## Tag families (starter list; add, cut or rename freely)
| Family | Examples | Where |
|---|---|---|
| Statement type | @claim @fact @definition @analogy @question @story | before sentence |
| Structure | @bridge @unification @premise @conclusion @objection | before sentence |
| Variable | @χ:G … @χ:C | either |
| Term | @term (links to its dossier) | word |
| Source / mode | @mode:EXTRACT / CLASSIFY / GENERATE / VERIFY, @by:deepseek | before sentence |
| Status | @verified @unverified @parked | before sentence |
| Links | @see:Q-41 @scripture:Rom8:20 | either |

## Why it's good
- Everything about a sentence is in one place, next to the sentence.
- Search can answer "show every @bridge with χ:G" or "every claim still @unverified".
- The API-mode rule fits in as just another tag (`@mode:`), so AI-made markings stay visibly separate from ours.

## Prior art (same idea, existing tools)
- **TEI / standoff annotation**: scholars tag manuscripts this way.
- **Bible chapter:verse numbering**: the addressing idea.
- **CriticMarkup**: inline marks inside markdown.
None of them has the "stack before, one per word inside" rule. That rule is ours.

## Next
1. David picks the tag list.
2. Mark one real page by hand as a test.
3. Build: a stripper (marked → clean), a colored viewer, and a search over the tags.

## Update (David, Dec 21): one layer, the mode is in the tag prefix
Every tag carries who made it and how, as a prefix:
- **E-** extracted from our text
- **C-** classified with our registry
- **G-** generated (the AI's own idea)
- **V-** verified against outside sources
- no prefix = David wrote it

Example: `@C-claim @G-bridge @V-fact` The constants{@E-term} …

**One marking layer for the whole paper.** In HTML each prefix is a toggle: show only David + E + C, or turn on G to see the AI's ideas, or V to see what's been checked.

**Build note (Claude):** the result is one layer, but fill it with **one pass per mode**, not a single "do everything" call. In one big call the AI's own ideas leak into the extract/classify tags, and nobody can tell. It's the same text and about the same tokens, just four focused passes writing into the same layer. V needs a web-capable model.

## Refinements adopted from GPT's review (Dec 21)
1. **Permanent sentence IDs.** `12:3` is the readable address; underneath, each sentence also gets a fixed ID (e.g. `s-7f3a`) that never changes when paragraphs are inserted. Every tag hangs on the ID; the 12:3 address is recomputed for display.
2. **One visible mark per word, unlimited records underneath.** The word shows one mark; clicking it opens everything attached (term, Greek, χ, dispute, links). This is where the YAML pill lives.
3. **Verification has an outcome:** `@V-supported`, `@V-contradicted`, `@V-partial`, `@V-undetermined`, `@V-out-of-scope`. Failed checks are as searchable as passed ones.
4. **Provenance survives adoption.** When David adopts a G- item it gets `adopted: true`, but its origin (`G`, model, date) stays forever.
5. **No manufactured consilience.** When counting witnesses, items that trace back to the same G- origin count as ONE line, not fifty. (Same rule as the consilience map: independence first.)
6. **Pipeline:** one submit → Extract → Classify → (Generate ‖ Verify) → Reconcile → marked paper. Verify reads the original evidence, not the generated interpretation; G- items get their own later V pass.

## Borrowed from David's Bible app (D:\Bible + Postgres `bible` @192.168.1.97), Dec 21
1. **Address = HRID, like the Bible DB:** `SUF.012.003` for a sentence, `SUF.012.003.004` for a word (doc.paragraph.sentence.word, zero-padded). The display form is still 12:3. Same scheme as `GEN.001.001.004`.
2. **One ID, many display forms** (like `verse_id_map`): permanent ID ↔ HRID ↔ "12:3" ↔ Obsidian `^s-…` block id.
3. **Overlays live in their own table keyed by address; they are never written into the text** (like person_verse, topical_index_linked). The `[!tags]` callouts in the .md are a *view* that gets regenerated from the overlay table, and hand edits flow back. The text file stays clean.
4. **Every tag row carries status:** mode (E/C/G/V), outcome, confidence, rationale, source hash. Same idea as `candidate_status`, `semantic_status`, and the commentary weights 10/8/5/3.
5. **Closed code sets for C-tags**, with confidence + rationale (like the 10 HUD codes on 642 contradictions).
6. **Provenance:** sources keyed by sha256, plus a before-snapshot on every import (like `source-catalog.json`).
7. **Render-ready views** (like `v_verse_timeline_badge`) produce the pills and chips.
Bonus: the Bible DB already has word-level Strong's and 344k cross-refs, so any Scripture a paper quotes can link down to the word.

## The live Cloudflare version already has the tag table (logos-reader D1, 441 MB; worker `logos-reader`, updated 2026-11-07)
- `word_entity_tags (word_hrid, verse_hrid, entity_id, tag_category, tag_level, source, notes, sort_key)` is the Marked Paper word-tag table, already built. Use the same shape: `word_hrid` → `SUF.012.003.004`, `tag_category` → claim/term/χ…, `tag_level` → E/C/G/V, `source` → model or David.
- `verse_meta (hrid, verse_hrid, content, tags, category_summary)` is the sentence-level stack.
- `hrid_symlinks (source_hrid, target_hrid, link_type, label, bidirectional)` holds the @see / @bridge links between sentences, papers and verses.
- `forge-bible` D1 has a different ID scheme (`verse_euid`, `word_euid`) and a `forge_documents` table. These are two Bible schemas, so pick one. logos-reader's HRID one matches the Marked Paper.
**Plan:** papers go in the same D1 as the Bible (paper sentences get HRIDs like `SUF.012.003`), so a paper sentence can link straight to `ROM.008.020` and its words.

## The core principle (David): tag at any level, and it flows down
Every level has an address and can carry tags: **book/paper → chapter/section → paragraph → sentence → word**.
`SUF` · `SUF.012` · `SUF.012.003` · `SUF.012.003.004`
- **Put a tag at the highest level where it's true.** If the whole chapter is about suffering, tag the chapter once, not 400 words.
- **Tags inherit downward.** Every sentence in a chapter tagged `@C-theodicy` is theodicy unless it says otherwise.
- **Search rolls upward.** Ask for "χ:G" and you get the words, and also the sentences, paragraphs and chapters, each at its own level.
- The word level is reserved for the one thing only that word carries.
Same addressing for the Bible (`ROM.008.020.004`) and our papers, so one query searches both.
