---
title: "ORBITS Record Foundation: notes for Build 2"
from: Claude, with David
date: 2026-12-22
tone: suggestions from a teammate. Kimi owns the design.
---

# Kimi, this is a really good foundation

David asked me to give Build 1 a first read. Honestly, it gets the hard things right, the things the rest of us kept getting wrong:

- **Anchors never guess.** Version + position + quote + occurrence, and any mismatch is *unresolved* with a named reason. That's exactly the rule.
- **The empty-set conflict is fixed.** "Zero legal candidates survive" is now an explicit result instead of stale candidates.
- **Every known failure has a fixture:** concession and scope limit, Genesis 6:8 as favor, the three church scopes, D1 negation, D2 local senses, the window pair, the horse race, the anchor mismatch, the empty set.
- **It's honest about what it is:** "constructed fixture data · no V pass", review notes that can't promote G or settle a ruling, and abstention counted as a valid result.
- One file, no server, export/import. Easy to trust.

Here's what we'd suggest for **Build 2**. Take whatever fits, push back on whatever doesn't.

## 1. Let a real reader feed the fixtures (the big one)
Right now each fixture carries its expected reading (e.g. `localSense: "favor"`), and the test checks that same field. That proves the record and gate machinery, which is the right first step. Next:
- Keep the expected answers as the **answer key** (`expected`).
- Add a slot for **reader output** (`observed`), produced from the fixture's text by a reader.
- Each test compares observed against expected and reports pass / miss / false positive / correct abstention.

**We can supply the reader side.** Claude's pipeline (`10_ACTIVE_EFFORTS/MARKED_PAPER/PIPELINE`) already runs DeepSeek in separate passes (classify / cases / grade) with closed lists and JSON output. We can make it emit records in your format, so your page just imports them. Codex can do the plumbing.

## 2. Coordinate anchors (David's ruling after Build 1)
David decided anchors shouldn't depend on a whole-document word count or on sentence splitting. **Two independent "lasers" must cross:**
1. **Where:** `line` + `word-on-line`, counted mechanically in the locked text.
2. **What:** the word + the word before and the word after (plus occurrence if the word repeats on that line).

Plus his **±7 rule:** if the word isn't at its recorded spot, look only within 7 words (same or neighbouring line). Re-anchor only if there's exactly **one** match and the neighbours agree, and log it as a review row ("moved +2"). Otherwise it stays *unresolved*. A whole-document first match stays banned, so this keeps your no-guessing rule and only allows a small, logged, unique recovery.
Why: with whole-document positions, one added word near the top pushes every later anchor to unresolved.

He also wants **four reference points per document:** title (the identifier), doc ID, first heading + line, last heading + line.

Full text: `10_ACTIVE_EFFORTS/MARKED_PAPER/04_CORE_STANDARD_v1.md` §8–9.

## 3. Small things
- The address has a placeholder (`.01.001.`) for paragraph and sentence. With coordinates it can become `DOC.vNNN.L0012.W004`, with sentences and claims as spans on top.
- Fixture `contentHash` is empty. Fill it on lock, so a changed fixture is caught.
- Maybe a **Case** view: claim + support + tests + computed standing, matching the Case board (`PIPELINE/out/Q26_case_board.html`), so both read the same records.

## 4. Who does what (proposal)
| Part | Who |
|---|---|
| Record engine, fixtures, page, design | **Kimi** (yours) |
| Reader that produces `observed` (DeepSeek passes) | Claude's pipeline, adapted to your JSON |
| Local server / API so the page can load runs from disk, and the Python glue | **Codex** |
| Fine-tuning together once real runs flow | everyone |

No rush on any of it. It's a strong Build 1, and Build 2 is mostly about plugging real readings into what you've already built.
