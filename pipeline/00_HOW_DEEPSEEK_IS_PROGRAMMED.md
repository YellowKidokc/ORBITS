---
title: "How the DeepSeek classification pipeline works (handoff for another AI)"
created: 2026-12-22
author: Claude (Opus 5.5)
for: any AI picking this up (e.g. the one working on the Witness folder)
code: this folder: step1_anchor.py · step2_deepseek.py · step3_board.py · splitter.py
standard: ../04_CORE_STANDARD_v1.md (read §1–9 first)
---

# How DeepSeek is programmed to classify David's papers

## The one-paragraph version
**Scripts do everything mechanical; DeepSeek only does the reading.** A script locks the file and anchors every word by coordinates (no AI). DeepSeek then runs **separate passes, one job each**, choosing only from **closed lists of labels**, and returns **JSON**. A final script combines everything and **computes each Case's standing itself**. DeepSeek is never allowed to say whether something is true, never invents labels, and every grouping or link it proposes is marked **G / proposed** until a human confirms it.

## The API call (same for every pass)
- Endpoint: `https://api.deepseek.com/chat/completions` (OpenAI-compatible). Model: `deepseek-chat`.
- `temperature: 0` (repeatable), `response_format: {"type":"json_object"}` (forces JSON), `max_tokens: 8000`.
- Key: read from the environment variable `DEEPSEEK_API_KEY`. **Never write the key into a file or repo.**
- 5 retries with 15-second waits; connections sometimes drop on long calls.
- Plain `urllib`; no SDK needed. See the `ask()` function in `step2_deepseek.py`.

## Step 1: anchor (no AI) → `step1_anchor.py <file> <DOC_ID>`
1. Copy the source into `locked/` with its SHA-256. All work refers to that locked version.
2. Record **four reference points**: the title (the identifier), the doc ID, the first heading, the last heading.
3. **Every word gets a coordinate:** line number + word number on that line, counted mechanically, plus the word before and after it (the quote check).
4. Sentences are **spans laid on top** (`DOC.L00035W001` = line 35 from word 1), made by `splitter.py`, which protects "c.", "et al." and initials. Sentence structure is never the address.
5. Section tags come from headings (here `## Q00`…`## Q25`).

## Step 2: DeepSeek passes → `step2_deepseek.py <DOC_ID>`
Per section, three separate calls, each one job:

| Pass | Job | Mode stamp | Rules in the prompt |
|---|---|---|---|
| **Classify** (in chunks of 45 sentences) | label each sentence | **C** | Only the 21 full-name labels: Domain (God, Logic, Mathematics, Physics, Human life) · Question (Existence, Distinction, Relation, Orientation) · Function, exactly 1 (Define, Assert, Support, Test) · Evaluation *applies* (Correspondence, Coherence, Fruit, Covenantal fidelity), **never whether it passes** · up to 3 key words, no names or numbers |
| **Cases** | group sentences into Cases: one claim + support + tests + connections | **G-proposed** | Direction rules spelled out (evidence → claim, objection → the claim it attacks); an untested hypothesis can never "Support"; every objection must be a test on its target; use only the sentence IDs given; add nothing |
| **Grade** | grade each support item | **C** | Source type from a closed list of 11; four tests (cost, outsider, durable, checkable) = yes / partial / no / unknown; **grade the witness, not the event**; an `independence_key` naming the original source so echoes group together |

It's resumable: finished sections are saved, and a re-run skips them.

## Step 3: combine (no AI) → `step3_board.py <DOC_ID>`
- **Standing is computed here, never by the AI:**
  - Evidence only counts if it's graded, checkable, and not a "discovery only" or "ministry/secondhand" lead.
  - A "proof" without a real receipt counts as argument.
  - The outcomes: Supported / Supported with limits / Supported, contested (a test *weakens* it) / Argued / Asserted / Refuted.
- **Independence:** support items that share an `independence_key` count once.
- Output:
  - `out/<DOC>_case_board.html`: every Case, with coordinates (L:W) that show the exact sentence on hover;
  - `out/<DOC>_tag_table.csv`.

## Lessons learned (each one cost us a run)
1. **40 labels was too many.** DeepSeek got noisy (188 word tags, "Christians" tagged as God). 21 labels gave zero invented labels.
2. **DeepSeek marks everything "supported" if allowed to.** So the classify pass only says which check *applies*. Truth outcomes need a real verify pass with sources.
3. **Link direction flips** unless the prompt states it explicitly.
4. **Its word numbers are often off by 1–2.** Don't trust its counts. Anchor by coordinates in code, recover within ±7 words only when the match is unique and the context agrees, and otherwise mark it unresolved.
5. **Escape HTML after counting words, not before** (`>` → `&gt;` added a fake word once).
6. **Standing logic gets fooled by label text** ("No receipt exists" read as a receipt). Compute from structured fields only. Keep `negtest.py`-style attack tests (see `../CASE_RUN3/negtest.py`).
7. Keep outputs small per call. A cross-paper call with too many items got cut off, so cap it (e.g. "at most 25 links").

8. **A stated kill condition is not a met one.** DeepSeek marked David's "Kill condition: show X" lines as refuting the claim (24 cases called Refuted). Step 3 now treats kill conditions as falsifiable and open: a strength, not a refutation.

## For the Witness work specifically
Witness Logic Hub tests whether a conclusion **survives removing inputs** and counts shared-source copies as one method. That's the same independence rule as `independence_key`. The natural joint: feed Witness the Cases (claim + support items + independence keys) from step 3 and let it compute the cut sets and recovery. Keep its rule that survival is not truth.

## Current run
`01_CORE_26_QUESTIONS_AND_ANSWERS.md` (Q00–Q25, 27,833 words, 2,191 spans), doc ID `Q26`. Results go to `out/`.
