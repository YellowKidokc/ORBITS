# Proposal: one spine, swappable bits, one graph

**Status: built on 2026-12-26 at David's request, before the Codex check.** The text below is the original proposal. Differences are listed under As built.

## The idea
The 13 SPINE levels are the handle. What gets asked or done at each level is a bit. Any bit can go in, every bit returns the same kind of record, and every record goes into one graph.

## Fixed rules
1. The 13 levels and their order never change. God is the foundation. God Is is A0, counted once.
2. A bit can change questions or method. It cannot add, drop, rename or reorder levels.
3. A bit may leave a level unanswered. The record then says so.
4. Unresolved stays unresolved. No bit has to produce an answer.
5. Results from different bits are never averaged. Conflicts are recorded and a person rules on them.
6. Python and AI readings stay blind to each other until both are saved.

## Two kinds of bit
| Kind | Examples | Cost to add |
|---|---|---|
| **Question set** | SPINE default, review questions, Kimi report questions, epistemic, ontology | A data file |
| **Method** | Word-by-word, truth table, clock check | Code that returns the standard reading |

A question set only changes what is asked. It adds no reasoning. The current Python readers mostly match words (B15, B16), so their results must be labelled as word matching whichever bit is loaded.

## Bit file
```json
{"schema": "orbits.bit.v1", "id": "spine-default", "version": "1", "kind": "questions",
 "levels": [{"order": 1, "label": "Foundation",
             "questions": ["What reality or ground is this account about?"]}]}
```
`questions` is a list because Kimi's template asks several per level. A method bit names its `method` and the levels it covers. Loading rejects changed labels or order.

## Reading record
One reading is one claim, at one level, with one bit, by one reader.

| Field | Holds |
|---|---|
| `id`, `time` | Unique ID and when it was made |
| `case`, `level` | The claim and level 1 to 13 |
| `bit`, `bit_version`, `bit_digest` | Exactly which bit ran |
| `reader` | Person, Python method or AI model |
| `source`, `span` | Source hash and exact location |
| `answer`, `status`, `basis` | Result, including unresolved, and why |
| `depends_on` | IDs of readings this one relies on |
| `replaces`, `reason` | Earlier reading it revises, and why |

Readings are never overwritten. A revision is a new reading. When one is replaced, everything that depends on it is marked for recheck (B20).

## Where it plugs in
- **Record:** add optional `bits` and `readings` lists to `orbits.record.v1`. No new container. From reading the code, `record-foundation` accepts and re-exports extra fields. Test this before relying on it.
- **Bits:** move the questions out of `apps/guided/spine.json`, `apps/variants/resolution.py` and `apps/guided/template.json` into three bit files. Keep the wording exactly.
- **Graph:** extend `apps/variants/variants.py`. It already reads ORBITS, 7Q and Atlas trail records and flags cycles.
- **Report:** Kimi's design is unchanged. It gains the bit name and version beside each answer.

## Graph
- **Nodes:** source, claim, reading, bit, ruling.
- **Edges:** cites, reads, used bit, depends on, replaces, conflicts with, rules on.
- The record file is the original. The graph is rebuilt from it, so the two cannot drift apart.
- The Atlas trail logs only its own edits today. Linking claims to the real Atlas needs its original HTML, which is not in this repository.

## Build order
1. Fix false certification and lost work: B01, B02, B04, B05, B13.
2. Add the reading record.
3. Move the three question sets into bit files, with `spine.json` as default.
4. Send readings to the graph, then to the report (B03, B08).
5. Pilot one paper with two bits. Add no more bits until it passes.

## The pilot passes when
- Changing the bit changes no level name, order, claim or source.
- Every printed answer traces to a reading, a bit version and a source location.
- Two bits that disagree show as a conflict in the graph and the report.
- Withdrawing one reading marks its dependents for recheck.
- Mutually supporting claims are flagged, not certified.
- Close, reopen, export and import lose nothing.
- An unanswered level prints as unanswered.

## For Codex to challenge
1. Is extending `orbits.record.v1` safe for every app that reads it, or is a v2 needed?
2. Do the three question sets ask compatible things at each level? If not, a shared level name hides a real difference.
3. Can word-by-word fit one level per reading, or does it need to run before the spine and feed it?
4. What stops someone swapping bits until they get the answer they want? Proposed: every run stays in the record and the report lists all bits tried.

## Decided
David confirmed `spine.json` as the default question set on 2026-12-26. The other two sets stay available as named bits, as proposed above.

## As built
- **Container:** the graph has its own file, `orbits.graph.v1`. `orbits.record.v1` is locked to one source, and a graph has to hold several papers. This answers question 1 below "For Codex to challenge".
- **Bits:** `apps/bits` reads the three question sets from the files that already hold them, so there is one copy of each.
- **Location:** the graph lives in the guided workbench. SPINE writes to it as you answer. Argument review and Independent review join it when you add their exported files. They do not write to it live.
- **Extra bit:** word-by-word was added, as a method at the Definition level (question 3).
- **All sets tried are listed** in the report with their fingerprints (question 4). Someone can still clear the graph and start again.
- **Epistemic set:** version 1, approved by David on 2026-12-26. The questions are the same as in draft 0.1.
- **Not built:** an ontology set. A bit menu in Argument review. Live writing from the other apps. A link to the real Atlas, which needs its original HTML.

## Pilot result
One paper (the prepared example in `dual_review`), two sets, 52 readings. `apps/guided/test_graph.py` checks each condition above. All pass.
- Six levels had different findings. Several come from the two sets asking different things, which supports question 2: a shared level name can hide a real difference. The page says so when the questions differ.
- The second reading was written by Claude after seeing the first. The pilot tests the record keeping. It does not test whether two independent readers agree.

## Several axioms on one paper
Tested 2026-12-26 at David's request. SPINE describes one commitment, A0. The graph had no way to mark a claim as granted, so several axioms could be written down but not told apart from claims. The Argument review checker accepted several premises but not a rule that needs two of them together.
- The graph now records granted axioms, numbers them and shows which claims depend on each. `spine.json` is unchanged and A0 is still counted once.
- Argument review now reads rules such as `G & M -> R` and lists which premises the conclusion needs.
- Example: four axioms and five claims from the prepared paper. Claude chose the axioms and links.
- SPINE sheets still have one Axiom level per claim. They do not split it by axiom.
- **Ruling, David, 2026-12-26:** a paper's other axioms rest on A0. The graph applies this top-down. Bottom-up leaves it out, because that direction keeps God Is out of the reasoning until it is warranted. Reports mark the dependence as the rule's, not the paper's.
