---
title: "Addressing Standard (one design, used everywhere)"
created: 2026-12-21
source: David (design), Claude (written up)
status: proposed standard. Lock it after one real paper is marked.
---
# Addressing Standard

## 1. Levels (every level can carry tags; tags flow down)
| Level | Address | Example |
|---|---|---|
| Work (book / paper) | `DOC` | `SUF` · `ROM` |
| Chapter / section | `DOC.ccc` | `SUF.012` |
| Paragraph | `DOC.ccc.pp` | `SUF.012.03` |
| Sentence / verse | `DOC.ccc.pp.sss` | `SUF.012.03.004` (Bible: `ROM.008.020`, verse = sentence slot) |
| Word | `….www` | `SUF.012.03.004.007` |
| Mark (punctuation after a word) | `….www~` | `….007~` = the "!" after word 7 |
| Letter (rare) | `….www:n` | `….007:1` = first letter of word 7 |

**Words are counted without punctuation**, so word numbers always match the Bible DB's `word_position`. Punctuation hangs on the word before it (`~`), so it can be tagged without shifting any word number. That gives every slot an address (David's "214 slots": words + marks), and the letter level exists only for the rare case.

Every address also has: a **permanent ID** (survives edits) and **display forms** (`12:4`, Obsidian `^s-…`).

## 2. Unlimited tags per slot; one VISIBLE mark
- In the data: a word can carry as many tags as needed (one row each).
- On the page: one underline (color of the top-priority tag) + a small count `²` `³`. Hover/click → the full list (pill).
- Priority for which color shows: V (contradicted) > χ > C > E > G.

## 3. One table holds everything (Excel, D1, Obsidian, HTML all read it)
| address | level | tag | mode (E/C/G/V) | outcome | confidence | source (David / model) | date | note |
|---|---|---|---|---|---|---|---|---|
Same shape as logos-reader's `word_entity_tags`. Excel can edit it; the Obsidian `[!tags]` callouts and the HTML page are generated from it; edits flow back.

## 4. Tag at the highest true level
Chapter-wide → tag the chapter. Sentence-wide → stack before the sentence. Word-specific → on the word. Never repeat an inherited tag lower down.

## 5. In the markdown (Obsidian-native, human-editable)
```
**12:4** That doesn't explain every tragedy! ^s-…
> [!tags]- 12:4
> @C-concession @C-scope-limit | 4:every @C-limit @G-hinge · 5:tragedy~ @C-emphasis
```
`4:every @C-limit @G-hinge` = two tags on one word. `5:tragedy~` = the "!" after word 5.

## 6. Making David's work an "immovable object" like the Bible
The Bible works because its text never changes. Our papers do change. So:
1. **Lock before tagging.** A paper gets addresses only when it's locked as a version (`SUF v1`), like a Bible edition. The canon folder (`AXIOM/00_CANON`) = locked papers. Drafts get no word tags, only light sentence tags if any.
2. **Each sentence stores a fingerprint** (a hash of its exact text) next to its permanent ID.
3. **Every word anchor stores the word itself + its occurrence** (`suffering#2`), not just its number. Same idea as the web-annotation standard (Hypothesis): quote + position.
4. **When a new version is locked, a migrate script runs:**
   - unchanged sentence (same fingerprint) → keeps ID and all tags automatically
   - small edit (most words the same) → keeps ID; word tags re-attach by word; any that can't re-attach are flagged
   - rewritten or new sentence → new ID; its old tags go to a review list ("orphans"), never silently lost
5. **Old versions stay**, so a citation to `SUF v1 12:4` always resolves, like quoting the KJV vs the ESV.

## 7. Two anchors: what David wrote, and what he meant (GPT, adopted Dec 21)
**The word is the anchor for what you wrote. The proposition is the anchor for what you meant.**
| Identity | Example | Anchors |
|---|---|---|
| Concept ID | `ST.GRACE.03` | what we're discussing (Definitions / spiritual terms) |
| Claim ID | `CL.GRACE.001` | what we're asserting; survives rewording |
| Occurrence ID | `SUF v1 012.03.004` | where and how it was said (sections 1–6) |
- A rewording that keeps the meaning → same claim ID, new occurrence.
- A rewording that changes strength or meaning (theology → mechanism → formal) → **new claim ID linked to its predecessor** (`refines`, `strengthens`, `formalizes`).
- A disproven or withdrawn claim keeps its ID and history.
- **ORBITS proposes** the concepts and claims each sentence revolves around. One sentence can sit in several orbits. Enter through Grace and find the math; enter through closed systems and find the theology.

**Guardrails (Claude):**
1. ORBITS and claim matching are **G-mode** (the AI's judgment). "These 20 sentences are the same claim" is a proposal until David confirms it. Otherwise the AI merges ideas David holds as distinct, or splits one he holds as one.
2. 20 occurrences of one claim are **one claim said 20 times, not 20 witnesses**. The consilience counting rule applies.
3. Claim IDs start small: only for claims David marks as load-bearing (the axioms, the canon), not every sentence.

## 8. Two kinds of anchor: word nodes and span nodes (David, Dec 21)
| Kind | Anchors to | Examples | Who reads it |
|---|---|---|---|
| **Word node** | one word (or punctuation slot) | concept, term, χ variable, person, ORBITS letter | ORBITS word reader, Definitions |
| **Span node** | one or MORE sentences, grouped | claim, argument, proof, evidence, objection, concession, story | argument reader |

- A span node **sits in the middle** of its sentences. It is its own record with an ID (`CL.GRACE.001`, `EV.JULIAN.001`), and it lists the sentences that make it up:
  `CL.SUF.003 = SUF.012.03.002–004 + SUF.014.01.001` (sentences can be spread out, even across papers).
- **Things come into a span node** by typed links: evidence `supports`, objection `challenges`, scripture `grounds`, math `formalizes`, story `illustrates`, refinement `refines`.
- **Spans can contain spans:** an argument = premise claims + conclusion claim. That's how the proof chain gets built.
- **Rule of thumb:** if it takes a sentence to say it, it's a span node. If one word carries it, it's a word node.
- In Obsidian/HTML: a span shows as a bracket or tint across its sentences, with one pill for the node; word nodes stay as underlines + glyphs.

## 9. Three readers, one table (GPT, adopted Dec 21)
| Reader | Center | Answers | Anchor kind |
|---|---|---|---|
| **Concept** | word / phrase | What does it mean? | word node |
| **Argument** | sentence / span | What is it claiming? | span node |
| **Process** (ORBITS O·R·B·I·T·S) | event / sequence | How does it work? | span node |
All three write rows into the one tag table. Fields kept separate: **mode** (E/C/G/V), **reader** (concept/argument/process), **classifier** (David / workbook / model name), **outcome**.
The user sees three questions when clicking anything; everything else unfolds under them.
GOD IS stays the root ontology; ORBITS classifies processes within it. A crosswalk is needed before merging their vocabularies.

## 10. Aggregation: the part that matters most (David, Dec 21)
"We can classify a billion times; if we can't see how those billions connect into consilience and evidence, none of it matters."
1. **Never lose anything:** the tag table is append-only. Corrections add a new row that supersedes the old one; history stays.
2. **Roll up by address:** word → sentence → paragraph → chapter → paper → corpus. Any level shows the totals beneath it.
3. **Roll up by node:** every row that points at a claim (supports / challenges / grounds / formalizes / illustrates) gathers on that claim's card.
4. **Count independence, not volume:** rows are grouped by origin (same source, same AI-made link, same paper copied) before counting. 50 echoes of one source = 1 line.
5. **Each claim card shows:** independent lines for · independent lines against · open checks (V undetermined) · David-confirmed or not. This is the consilience map, generated per claim instead of by hand.
6. **The case = the claim cards linked into arguments** (span inside span), so the strength of the whole case can be read from the bottom up and every number clicks down to its sentences.

## 11. The systems, and the truth layers that aggregate them (David, Dec 21, using Kimi's ORBITS)
**Two classification systems (ORBITS already has both):**
| System | What it does | Kimi's piece |
|---|---|---|
| **Exhaustive** | classify everything, no category left undone | the 964-operator Catalog, 66 senses, lexicon |
| **Simple: the agent in the world** | how a person moves through reality, read like physics | the six lenses O·R·B·I·T·S, 12 states, rules R1–R10 |

**The truth layers are how it aggregates.** Each claim card is scored separately on each kind of truth, each with its own checker (from Kimi's `truthKinds`):
| Truth layer | True when… | ORBITS lens | Checked by | Our system |
|---|---|---|---|---|
| Correspondence | it matches how things are | R | evidence | V-tags, sources, the consilience map |
| Coherence | it fits with everything else true | I | consistency check | Lean 4 / Z3 |
| Pragmatic | it bears fruit over time | T | track record | Fruits |
| Personal / covenantal | someone keeps faith | O + B | faithfulness over time | stories, testimony, Scripture's covenant record |
(Deflationary is listed as the rival view: it denies truth adds anything.)

So: classify everything (exhaustive) → read the agent's path (ORBITS) → **aggregate each claim on four truth layers**, never adding them into one number. A claim strong on correspondence but untested on coherence shows exactly that.

## 12. The truth layers are bridge layers (David, Dec 21; discovery mode, a working hypothesis)
Each kind of truth is a **channel**: how a person comes to know, and which way it runs.
| Bridge | Runs between | How we learn through it | Example |
|---|---|---|---|
| Correspondence | person ↔ physical world | the world pushes back | the glass breaks; gravity; the fire burns |
| Pragmatic | person ↔ world over time | consequences accumulate | what a habit or a lie produces years later |
| Coherence | mind ↔ Logos (order itself) | contradiction is felt; math holds | logic, Lean 4; passes toward God as Logos |
| Personal / covenantal | person ↔ person ↔ God | faithfulness kept or broken | hurting someone; trust; prayer; covenant |
Some bridges run **through the earth** (correspondence, pragmatic); some **pass directly toward God** (coherence as Logos, covenant as Person). A claim card shows which bridges carry it.

**Four readings of one thing (GPT, adopted):** What is it? (Universal) · How does it work? (Physical) · How do we experience it? (Experiential / ORBITS) · What does it tell us? (Truth / bridges).
Kimi's existing pieces stay underneath: six operating categories (God · Human in Christ · Human · Mathematics · Physics · Process) and three levels (Entity · Relationship · Interaction).

**Counting rule (GPT, adopted):** one event read four ways is still ONE observation. Only independent observations converging count as consilience.

## 13. The operating rules of each layer (David confirmed: "There it is.", Dec 21)
| Layer | Operating rule |
|---|---|
| **God** | **Love.** Love God with all your heart and soul; love your neighbor as yourself. Everything is measured by relationship. |
| **Physics** | **Consequence.** Cause and effect, conservation, entropy. Nothing from nothing; a closed system runs down. |
| **Logic / math (Logos)** | **Non-contradiction.** What is, is. |
| **The person (ORBITS)** | **Choice.** You reap what you sow; once acted, it is history (R4). |
| **The bridge** | **Grace.** Restoration from outside the system (R9) that keeps the history (R10). |
The person stands where love meets consequence. Broken past self-repair, the only way back comes from outside. Every claim card and every ORBITS reading can be placed against these five rules.

## 14. Evidence grading (David, Dec 21)
Every V-tag / evidence span carries **source type** (Academic · Firsthand/named · Documentary testimony · Christian journalism · Ministry/secondhand · Critical/context · Discovery only) and **the four tests** (Cost · Outsider · Durability · Checkable; each yes/partial/no). Grading comes before independence counting. Full table in `03_REPORT_FOR_KIMI_Claude.md` Part 14.

## 15. The missing layer: God's judgment (David, Dec 21), already formalized in GMF 3 "The Trilemma"
Source: `Desktop/Master EXCEL/GMF 3 the Trilima (1).xlsx` (Jul 15, the newer and larger copy; adds the Historical χ Scorer and the Claude-vs-GPT Convergence Map).
- **Operating rule of judgment: Justice · Mercy · Free Will.**
  J = victim made whole (T_A/D) · M = offender relieved (1 − T_B/D) · W = both take part freely.
- **In a closed system, J + M = 1** (no outside money: T_A = T_B). Full justice and full mercy together, with free will, is algebraically impossible. There are three corners and no centre.
- **J = M = W = 1 needs an external subsidizer.** That is grace: the bridge rule (R9) given its math. The Cross is the payer from outside the system.
- **The α rule:** punishment falls on the actual offender, at α = 1. Not their class, descendants, or someone who might offend. α > 1 is vengeance; α on a non-offender is collective punishment.
- Built-in tools: the J-M-W Diagnostic (scored across social radius Family → Federal), the Reciprocity Test (what you demand vs what you give), the Coherence Index (coerced vs voluntary cost-bearing).

**Where it sits in the layers:** between God (Love) and the person (Choice). Physics gives Consequence; Judgment asks who bears it. Love wants J, M and W all at once; only Grace makes that possible.
Every ORBITS Choice that harms someone can be read on J/M/W and α.

## 16. [SUPERSEDED by 04_CORE_STANDARD_v1.md: five axes, 21 labels] The simple core: four axes (GPT's proposal, Dec 21, after the 40-tag test proved too noisy)
| Axis | Asks | Codes |
|---|---|---|
| **Domain** | What part of reality? | G God · L Logic · M Math · P Physics · H Human (any number) |
| **Question** | What are we describing? | E Existence · D Distinction · R Relation · O Orientation (the GOD IS four) |
| **Function** | What is the sentence doing? | Define · Assert · Support · Test (DAST) |
| **Truth check** | How do we check it? | Correspondence · Coherence · Fruit · Covenantal fidelity → supported / challenged / unresolved / n.a. |
Plus the two axes we already had: **mode** (E/C/G/V: who made the tag) and **grade** (source type + four tests).
Everything else (claim, hypothesis, falsifier, testimony…) sits *under* one function; a new category must fit under one or prove the system can't hold it.

**Letter collisions to fix before building (Claude):** E (Existence vs Extract mode), D (Distinction vs Define), C (Correspondence vs Classify mode vs χ:C), K (Coherence vs χ:K), V (Covenantal vs Verify mode). Rule: in the data, every code carries its axis: `dom:G q:R fn:Assert tr:Corr=supported mode:C`. Single letters are only for on-screen pills, where the axis is shown by color/position.
**Judgment (§15)** sits in Domains G + H; the J·M·W reading applies to any H-Choice that harms someone.

## 17. The pill face vs the full matrix (David + the existing atoms repo, Dec 21)
`D:\GitHub\Faith-through-physics-atoms\00_DONE_FINAL_CPELFH_MASTER_PILL` already holds the *exhaustive* side: **418 categories** (169 core + 249 CHAPEL fields across 13 stations), with the rule **"every category is accounted for on every run: applicable / not applicable / unknown / not assessed; none may silently disappear."** That is the rigor layer.

**Design:**
- **The face (always the same):** the 21-label core. Domain · Question · Function · Truth check · Connection. A few points.
- **Inside: four modes of operation = the four functions.** Each holds its CHAPEL stations' full matrix:
| Function (mode) | CHAPEL stations under it |
|---|---|
| **Define** | DEF |
| **Assert** | HYP, claim |
| **Support** | EVD, PRF, VER, A-L4 (Lean), A-Z3, A-PY |
| **Test** | FAL, RIV (review) |
| *Connections* | LNK, ISO (isomorphism), ORB (ORBITS) |
- **Aggregation:** each face point is a roll-up of the matrix beneath it, e.g. `Support: 4 applicable of 70 · 2 supported · 1 Lean receipt · 66 not applicable`. The face stays small; clicking opens the full accounting, which shows the rigor.

## 18. Three records (GPT, Dec 21), plus one
| Record | Holds | In our system |
|---|---|---|
| **Object** | what something is (Grace, entropy, a theorem, a claim) | concept IDs (`ST.GRACE.03`), claim IDs (`CL…`), node IDs |
| **Occurrence** | how it's used *here* | an address row: `SUF.012.03.004.007` + its labels (domain, function, sense…) |
| **Connection** | how it relates | a link row: from → type → to, with why |
| **Review** (Claude, from the atoms repo rule) | a judgment about any of the three | verify result, receipt, David's adoption. Kept separate so a review never silently changes what it reviewed |
The one tag table holds all four as row types. The pill, the Marked Paper, the graph and the claim card are all views over them.

## 19. The Case (David: "There it is.", Dec 21)
**One word for claim + evidence + proof + tests + standing: a Case.** Standing is computed from the parts, never set by an AI:
Proven (real receipt) · Supported · Supported, with limits · Supported, contested (a live rival weakens it) · Argued (support is argument only) · Argued, contested · Asserted (no support) · Refuted.
Tested in run 3: 3 papers → 36 Cases → one Case Board (`CASE_RUN3/case_board.html`).

## 20. Research orientation (GPT, adopted Dec 21; David: "more logical, more oriented to research")
- **The paper is the permanent home of the work; ORBITS is the permanent home of its relationships.** A paper is never edited to add a relationship. ORBITS adds a record pointing at the paper's address. The pill is tiny: `paper · address · orbit ID`; everything else is retrieved.
- **ORBITS attaches at any resolution:** word, phrase, sentence, paragraph, passage set, whole paper, several papers, a video timestamp, an image region, an equation.
- **Each occurrence gets its own ORB ID; the shared concept gets its own ID**, so different senses of "grace" never collapse.
- **Five records:** Object · Occurrence · Connection · Review · **Source** (origin, file path, version + hash, original wording, every known copy, who recorded it, when). The atoms repo already has `source_uri`, `source_span`, `source_hash`, `raw_statement`.
- **Correction to §19 / Claude's ladder (GPT is right):** evidence and proof are **separate standards inside a Case**, not rungs of one ladder. A historical claim can have overwhelming evidence and never be provable; a valid proof can rest on unsupported assumptions. A Case reports each on its own line.
- **Compact code (display only, generated):** `D A S T C` digits with 0 not assessed · 1 present · 2 examined · 3 supported · 4 challenged · 5 failed · 8 not applicable · 9 undetermined. "Not applicable" and "not assessed" are never the same symbol.
- **Gutter (from the Bible app's SignalGutter):** 🟠 Meaning (Define) · 🔵 Argument (Assert) · 🟢 Evidence (Support) · 🟣 Evaluation (Test). Each dot opens its own section. Start the reader from the Bible app (`D:\GitHub\Bible-APP`); Scripture and papers keep separate authority and share the machinery.
- **Governing rule:** every finding traces back to the exact place it originated, the wording at the time, who interpreted it, and every later judgment.
