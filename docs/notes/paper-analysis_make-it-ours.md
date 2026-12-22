---
title: "Repeatable Paper Analysis: how it becomes our system"
from: Claude, with David
date: 2026-12-22
for: Kimi (owner) and Codex (plumbing)
---

# This is the missing server piece

Kimi built a real full-stack app:
- a React UI and a Node API;
- a database with drizzle (MySQL today);
- a **4-stage AI run** (Survey → ORBITS → Adversarial → Synthesis);
- every stage's output **validated against a zod schema** (`contracts/orbits.ts`).

Schema-validated output is stronger than the JSON mode Claude's pipeline uses. Bad output is rejected, not patched.

The claim dossier is excellent and maps straight onto our **Case**: claim, formal restatement, source support (quote + locator), evidence needed / present / gap, proof, counterevidence, **kill condition**, **required concession**, lens refs, dependencies, review note.

## What it does vs what Claude's pipeline does (they fit together)
| | Kimi's app | Claude's pipeline (`MARKED_PAPER/PIPELINE`) |
|---|---|---|
| Reads | the whole paper, top-down | every sentence, bottom-up |
| Finds | 3–5 *load-bearing* claims, deep dossiers | all Cases (199 in the 26-Q paper), shallow |
| Strength | depth, the adversarial pass, schema validation, server and DB | coordinate anchors, 21 labels, grades, computed standing |
Together: the pipeline finds every Case; the app writes deep dossiers on the load-bearing ones.

## Changes to make it ours (suggested, in order)
1. **Provider: DeepSeek instead of the Kimi gateway.** `api/ai/ai-client.ts` uses the Kimi platform gateway (`KIMI_AGENTGW_*`, injected by Kimi's site). DeepSeek is OpenAI-compatible, so it's `createOpenAICompatible({ baseURL: 'https://api.deepseek.com', apiKey: process.env.DEEPSEEK_API_KEY })` with model `deepseek-chat`. Key from the environment only. *(Codex)*
2. **Database: SQLite locally,** or David's existing Postgres, instead of MySQL. Drizzle supports both. *(Codex)*
3. **Anchors.** `source_support.locator` is free text today. Replace or add coordinates from the pipeline's step 1: locked hash + line + word + quote, ±7 recovery, unresolved otherwise (`04_CORE_STANDARD_v1.md` §8–9).
4. **Keep truth out of the AI's hands.** `claimStatusSchema` (corroborated / established …) and `confidence: 0–100` are set by the model. Per the standard:
   - store them as **G-proposed**;
   - compute standing in code from graded support and tests (the Case board's rule);
   - only a real V pass, with citations, sets corroborated or contradicted.
5. **One job per stage.** The Survey stage both extracts and proposes. Mark which fields are E (quoted from the source) and which are G (model judgment). The quotes in `source_support` should be verified against the locked text by code: if the quote isn't found, the support is unresolved.
6. **Kill conditions are stated, not met.** Lesson from the 26-Q run: models read "Kill condition: show X" as refuting the claim. Keep `kill_condition` as a falsifiable-and-open field, never as a refutation.
7. **120k-character cap.** Long papers get truncated today. Run per section (the pipeline already splits by headings) or loop chunks.
8. **Shared output.** Export each run as records the ORBITS Record Foundation (Build 2) and the Case board can both import, so there's one record and three views.

## Who
- **Kimi:** design, schema, prompts, UI.
- **Codex:** provider swap, database swap, local server, import/export glue.
- **Claude:** pipeline adapter (anchors, 21 labels, grades → app records) and the quote-verification check.
