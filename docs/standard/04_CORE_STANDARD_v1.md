---
title: "Core Standard v1: the five-axis, 21-label classification (consolidated)"
created: 2026-12-22
author: Claude (Opus 5.5), consolidating David's design with GPT's and Kimi's reviews
status: CURRENT. This replaces the four-axis/17-label text in 01_ADDRESSING_STANDARD.md §16. Where the two disagree, this file wins.
---

# Core Standard v1

## 1. Storage rule
**Store full names in the data.** Short codes are display only, and always shown with their axis (by color, position or prefix). A bare letter is never stored.
Example stored record: `domain: [Human] · question: [Relation] · function: Support · evaluation_applies: [Correspondence] · connection: supports → CASE.SUF.C11`

## 2. The five axes (5 + 4 + 4 + 4 + 4 = 21 labels)
| Axis | Question | Labels (full names) |
|---|---|---|
| **Domain** | What is it about? | God · Logic · Mathematics · Physics · Human life |
| **Question** | What aspect is described? | Existence · Distinction · Relation · Orientation |
| **Function** | What is the passage doing? | Define · Assert · Support · Test |
| **Evaluation** | How can it be checked? | Correspondence · Coherence · Fruit · Covenantal fidelity |
| **Connection** | How does it relate to another piece? | Supports · Challenges · Depends on · Corresponds to |

Detailed child types sit under a parent and keep their parent: hypothesis and conclusion are under Assert; evidence, testimony and proof are under Support; objection, counterexample, limit, concession and falsifier are under Test; grounds, qualifies, formalizes, illustrates and refines are under the Connection families.

## 3. Separate axes, never folded into the 21
| Axis | Values | Rule |
|---|---|---|
| **Mode** (provenance) | Extract · Classify · Generate · Verify | One API call = one mode. AI groupings and links are **Generate/proposed** until confirmed, even when their labels come from the registry. |
| **Evaluation outcome** | not checked · unresolved · supported · challenged · not applicable | Classification may say a check *applies*; only a real check, with citations, sets an outcome. The four checks are never totalled into one score. |
| **Evidence grade** | source type + Cost · Outsider · Durability · Checkable | A separate pass. It informs standing; it is not proof. |
| **Standing** (Case) | Asserted · Argued · Supported (with limits / contested) · Proven (conditional on receipt) · Refuted | Computed by code from graded support and tests, never by an AI or label text. Evidence and proof are separate standards inside a Case, not rungs of one ladder. |
| **Status** | lifecycle · editorial · canon · receipt | These are kept as separate fields. "Draft", "canon", "supported" and "receipt attached" are never one field. |

## 4. Other namespaces (separate, named, not mixed into the 21)
- one admitted root;
- four proposed attributes (Truth · Love · Grace · Generativity);
- the reader's four questions (What is it? How does it work? How do we experience it? What does it tell us?);
- warrant orders;
- six ORBITS lenses;
- the proposed layer sequence (God → Logic → Mathematics → Physics → Judgment → Person, with Grace as the external bridge). This sequence is **proposed and versioned, not a one-way entailment chain.**

## 5. Anchors (retraction)
**Retracted:** "give the word and let code find the number" and every **first-match** repair.
**Rule now:** a word anchor = locked source version + sentence fingerprint + word position + the word itself (+ which occurrence, if the word repeats). If they don't all agree, the record becomes **unresolved** and goes to a review queue. It is never moved to the first matching word.

**Two bugs found and fixed (Dec 22):**
1. **The three Iran marks Kimi flagged were a renderer bug, not a data error.** `build_html.py` escaped HTML before counting words, so "N > 50,000" became "N &gt; 50,000" and the extra "gt" shifted every later word by one. Words are now counted on the raw text. The data anchors (identify 9, Christian 11, risk 15) were correct all along.
2. **Sentence splitting** broke at "c." and "et al.". The new `splitter.py` protects abbreviations and initials. The suffering report is now 29 sentences, not 32. Run 2 stays a fixture on its old 32-sentence split; the next run uses the new one.

## 6. Connection edges
Each edge is stored once, with its direction:
`edge id · from → to · family · subtype · justification + source span · mode · classifier · scope/uncertainty · review status`.
Incoming links are an index, not duplicate assertions. "Corresponds to" names a shared pattern; any inference *from* the pattern needs its own directed claim. **An AI-proposed edge is Generate/proposed.**

## 7. Inheritance
A Case built on another Case inherits **access to its evidence and limits, not its standing**. The inference (e.g. "costly care → points to the Cross") needs its own judgment: that is the bridge test.

## 8. Anchors by coordinates, not sentence structure (David, Dec 22: "two independent lasers")
Sentence splitting is a *judgment* and breaks easily (c., et al., quotes, lists). The address must not depend on it.
**A word is located by two independent "lasers" that must cross at the same spot, in a locked version of the file:**
1. **Where (position):** line number + word number on that line, counted mechanically (no grammar, no AI). Equivalent form: character offset in the file.
2. **What (quote):** the word itself, plus the word before and after it.
If both lasers hit the same word → anchored. If they disagree → **unresolved** (review), never guessed.
(This is the W3C Web Annotation pattern: TextPositionSelector + TextQuoteSelector.)

**Sentences, paragraphs, claims and Cases become spans layered *on top of* the coordinates**: `from L12:W4 to L13:W9`. If the splitter is wrong, only that span record changes; no word address moves.
Display forms (12:4, SUF.012.03.004) are generated views, not the anchor.

## 9. Reference points and the ±7 rule (David, Dec 22)
**Document level: four reference points** (like registration marks on a printed sheet), stored when a version is locked:
1. **The identifier: the title**, the thing least likely to ever change. It's the primary key a moved or renamed file is recognised by.
2. The document ID in the front matter (e.g. `SUF`).
3. The first heading plus its first line.
4. The last heading plus its last line.
If a file moves, gets renamed or has its middle edited, the four points still find it. If several disagree, the document match is unresolved.

**Word level: bounded recovery, ±7 words.** If the word isn't at its recorded position:
- search **only within 7 words before or after** that position (on the same line or the line next to it);
- it must be the **only** match in that window, and the words around it must agree (quote check);
- if found → re-anchored, with the shift recorded (`moved +2`) as a Review row;
- if it's not within 7 words, or there are two candidates → **unresolved** for review. Never a whole-document first match.
(This narrows the §5 retraction: unbounded first-match stays banned; a small, unique, context-checked window is allowed and logged.)

## 10. The cumulative case (David, Dec 22: "it's right")
**A single line of reasoning is fragile; a case is many independent lines that fail in different places.**
- Concede it openly: a chained series (e.g. *Math Is Moral*) is a **conjunction**. Every link depends on the one before, so one broken link stops the walk. On its own it is one line, mostly on the Coherence bridge.
- **The case is built across series:** Math Is Moral + Consciousness + Moral experience + Costly care for strangers + The world obeys the math (+ others as they qualify). Each runs on a different bridge and would fail for a different reason.
- **Witness test:** the combined conclusion is robust only if no single removal kills it (cut set > 1). Report the cut set; never just the count.
- **Rules:**
  1. Don't double-count. The same argument in two series is one line, and everything derived from Theophysics itself counts as one line.
  2. Claim only what convergence supports: *"independent lines converge on Mind/Logos as the best explanation"*, not proof.
  3. The strongest counter-lines sit on the same board (the evidential problem of evil, debunking arguments).
  4. Strengthen a chain by giving its key stations their **own independent support**, not by adding more links.

## 11. Four judgment fields (from GPT's MIM / Tom analysis, Dec 22)
An action alone never establishes the orientation behind it. Every moral evaluation (the Judgment layer, ORBITS Choice readings, the "counterfeit fruit" work) records four separate fields:
1. **What was actually right**
2. **What the person believed was right** (perception)
3. **What the person authorized** (τ = the interval between perception and authorization)
4. **What actually happened** (outcome)
Right action from mistaken perception, and the same wrong reached by misunderstanding vs by deliberate rejection, must stay distinguishable. Never infer fields 2–3 from field 4.

## 12. Formal results: what a proof does and doesn't carry
GPT's Lean run on MIM.10B (`H:\Desktop\GPT\MIM - Truth layers and Witness\Gate.lean`, receipt `Lean.txt`, all four theorems "do not depend on any axioms"): under [σ, U_self] = 0 plus negation-respect, the orientation is preserved; crossing needs a non-commuting operation; and two different operators can produce the same crossing.
**Record it as:** the *conditional mechanism* is proved. The load-bearing premise, that every unaided human operation commutes with σ, is **not** proved and is where the case now rests (with MIM.07 and MIM.09).

## 13. Correspondence records: say how strong the map is (Dec 22)
Every bridge, isomorphism or correspondence record (physics ↔ theology law pairs, Operator Grammar rows, ISO records) carries:
- `map_type`: **isomorphism** (one-to-one and onto, structure identical) · **homomorphism** (structure preserved, some things merged) · **analogy** (resemblance, no formal map)
- `preserved`: which structure carries over (the operations or relations that survive)
- `kernel`: what the map **collapses or loses** (e.g. "extra qubits ≠ a person")
- `kill`: what would break the correspondence
IC-2 ("structural correspondence, identity not claimed") = **homomorphism**. Claim identity only for what survives after the kernel is factored out (First Isomorphism Theorem: G / ker φ ≅ Im φ). Cite a standard text (Gallian; Dummit & Foote), not low-quality proceedings.

## 14. Three independent measurements for every mapping (GPT correction, Dec 22)
**Correction (Claude was wrong):** "lossless both ways" does **not** equal isomorphism. A bijection on states can preserve 100% of the information and still break the operations. Example, ℤ₄: f(x) = x + 1 is reversible, but f(1+1) = 3 while f(1)+f(1) = 0. And a valid homomorphism can discard all information (map everything to the identity). Information and structure are separate measurements.
| Measurement | Question | Instrument | Field |
|---|---|---|---|
| **Information** | How much can we recover? | Shannon: R(X←Y) = 1 − H(X\|Y)/H(X), each direction separately | `forward_recoverability`, `reverse_recoverability` |
| **Structure** | Which operations survive? | Homomorphism tests: P = Pr[f(a∘b) = f(a)⋆f(b)] over tested operations | `operation_preservation`, `map_type`, `kernel` |
| **Orientation** | Does what's preserved serve the reference good? | Moral operator vs the reference | `orientation` (aligned / opposed / undetermined / n.a.) |
| *Restoration* | Can what was lost be restored? | Reachability, corrective intervention | `restorable` |
Keep these separate; no single combined score until an aggregation rule is defended. A *perfectly transmitted lie* = information preserved, orientation opposed: that's why information alone can't be the coherence factor.
**Formal isomorphism** still requires structure preserved by a bijection (AAA-000 Level 3, all four tests). The measurements let Level 2.5 be stated precisely (e.g. 0.94 / 0.72 recoverability, 0.88 operation preservation, lost: motive, authority, history) without claiming identity.

## 15. Assessment invariance and two levels of verification

**When expression changes and meaning stays fixed, the assessment must stay the same under the same evidence, assumptions and evaluation rules.** Investigate every discrepancy. A definition change can change the proposition. Establish which proposition each version expresses before judging the difference.

Apply ORBITS and the applicable Witness Logic checks locally at every rung. At rung 12, check the assembled argument globally. At rung 13, report the assessment and its sensitivity to changes in the inputs. A collection of sound steps can still fail if one step uses a term differently from the next.

Follow the [verification procedure and definition change record](05_VERIFICATION.md). The principle governs the system. The individual Witness Logic assignments remain proposals.
