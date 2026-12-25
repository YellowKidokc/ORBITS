# Verification across the thirteen rungs

[Core Standard §15](04_CORE_STANDARD_v1.md#15-assessment-invariance-and-two-levels-of-verification) governs both individual claims and assembled arguments. The rungs identify what is under examination. ORBITS and Witness Logic can examine each one.

## Local verification

For each rung, identify the input, question, assumptions and criterion for success. Compare three readings of the same input.

1. **Established method.** Apply the discipline's accepted test and cite the reference or rule.
2. **ORBITS method.** Record the system's analysis, including the source anchors and dependencies it used.
3. **Adversarial method.** Try to break the result. Record the counterexample, failed assumption or limits of the search.

Use Witness Logic wherever a mechanism applies, identifying which reading it informs. Keep each result and its evidence separate. For a missing result, distinguish inapplicable, unavailable and inconclusive, and give the reason. Explain disagreements before relying on the result. Carry unresolved differences into the assessment. Agreement alone cannot establish truth, especially when readings share a source or assumption.

### Proposed assignments

These are candidates for use at each rung. The table makes no claim about software coverage.

| Rung | Component | ORBITS method | Witness Logic candidate |
|---|---|---|---|
| 01 | Foundation | Reserved for discussion | Sufficient reason, model theory |
| 02 | Axiom | 7Q forward and reverse | Noncontradiction, independence |
| 03 | Definition | Word-level analysis, universal grammar | Identity, equivalence, set theory |
| 04 | Proposition | BFP-DG atomization | Predicate and propositional logic |
| 05 | Dependency | Recursive dependency mapping | Graph theory, cycle detection |
| 06 | Derivation | Formal reconstruction | Deduction, SAT/SMT, model checking |
| 07 | Evidence | Evidence protocol | Provenance, scientific methodology |
| 08 | Support | Toulmin examination | Truth maintenance, abductive reasoning |
| 09 | Challenge | ASPIC+ attack identification | Countermodels, reductio, adversarial testing |
| 10 | Alternative | Rival reconstruction | Counterfactual reasoning, abduction |
| 11 | Interpretation | Cross-domain bridge ladder | Model theory, structural preservation |
| 12 | ORBITS Check | Six lenses, universal grammar | Consistency, invariance, robustness |
| 13 | Assessment | Convergence and Why-Ladder | Sensitivity analysis, belief revision |

## Rung 03 — Definition change record

Keep the original intact. Create a linked record for each proposal and retain both branches through review.

| Entry | What to record |
|---|---|
| Original | Term, exact definition, source identifier and location |
| Disciplinary reference | Discipline, standard wording, authority, work, edition or version and locator. Document any difference from the original usage. |
| Proposal | Exact revised wording and reason for the change |
| Properties | Separate lists of preserved, introduced and removed properties. Mark unknowns explicitly. |
| Meaning | Equivalent, changed or unresolved, with justification and scope |
| Dependencies | Direct and indirect claim IDs, the proposition each version yields and the consequence for each claim |
| Original assessment | ORBITS findings, applicable Witness Logic results, evidence and assessment |
| Revised assessment | The same fields for the proposal under the same conditions |
| Comparison | Differences by field, first affected rung, explanation, outstanding questions and review decision |

### How to compare the branches

1. Fix the domain, assumptions, evidence, evaluation rules and tool versions. Preserve separate text anchors for each wording. Record any unavoidable change in conditions and isolate it before attributing an effect to phrasing.
2. Test equivalence independently of the assessment. Check quantifiers, negation, scope, units and exceptions. Where possible, show implication in both directions or give a case that distinguishes the definitions. An unsuccessful search for a counterexample can leave equivalence unresolved.
3. Run ORBITS and applicable Witness Logic checks on each branch. Trace each dependent claim even if the edited definition changes only outside that claim's domain.
4. Compare substantive findings field by field, including applicable checks, support, challenges and standing. Wording and coordinates may differ. Equal final standings can conceal a difference earlier in the reasoning.

| Meaning of the affected claim | How to handle the result |
|---|---|
| Equivalent | Expect the same assessment. If it changes, flag an invariance failure for investigation. Trace the first divergence through parsing, universal grammar, evidence links and evaluation. Preserve the pair as a regression case. |
| Changed | Reassess the new proposition. Explain any change by identifying the altered property and the inference that uses it. The assessment may also remain the same. |
| Unresolved | Keep both readings open and state what evidence or ruling would distinguish them. Matching assessments cannot establish equivalence. |

### Worked example

In a hypothetical instrument manual, edition 1, §3, a reading qualifies when it is “at least 10 V.” The proposed wording “greater than or equal to 10 V” preserves the boundary. With the same exact 10 V input, both must qualify. If one fails, inspect how the grammar encoded the equality case.

Changing the wording to “greater than 10 V” removes the boundary. The 10 V reading now fails, while an 11 V reading still qualifies. If an alarm requires two qualifying readings and these are the only two, the original rule triggers the alarm and the revised rule does not. That downstream difference follows from one removed property.

## Global verification and assessment

At rung 12, assemble the locally examined components. Trace each conclusion back through its dependencies. Check that definitions, domains and assumptions agree at every handoff, that reasoning avoids circular support, and that repeated evidence with the same provenance counts only once. Repeat the comparison through the whole argument. In the example, a classifier using the revised boundary and an alarm still counting readings under the original rule can each pass local tests while the assembled system fails.

At rung 13, report both levels of findings, unresolved conflicts and the assumptions or independent inputs whose removal changes the conclusion. Keep [Witness Logic survival checks](../../pipeline/00_HOW_DEEPSEEK_IS_PROGRAMMED.md#for-the-witness-work-specifically) separate from truth judgments. Preserve proposed groupings for human review and compute Case standing under the existing grading rules.
