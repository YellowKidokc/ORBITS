# SPINE verification

| Capability | Status | Finding |
|---|---|---|
| SPINE order and questions in the editor | VERIFIED | 13 labels in order; questions match spine.json exactly. |
| SPINE examination (reasoning) | PLACEHOLDER | A form. Any text, even "x" in every box, counts as filled. |
| Challenge, Alternative, Interpretation in parallel | PARTIAL | Grouped side by side on screen. No parallel state and no reconvening step. |
| Top-down and bottom-up | PLACEHOLDER | Changes one instruction sentence. The report's Top-down and Bottom-up fields always print "Unrun". |
| Circularity, hidden assumption and A0 double-count checks | PARTIAL | Restated premises are caught in the P/Q grammar, and variants warns on cycles. Mutual support is certified (B01). A0 "counted once" is a fixed label that nothing counts. |

The 13 labels are in the locked order everywhere. The editor's questions match `spine.json` exactly. God (the reality) and "God Is" (A0) are shown separately.

- **B04 (high)** The SPINE editor cannot reopen its own saved work. `apps/guided/app.js:137`
- **B05 (high)** Every keystroke stores the full before and after text. `apps/guided/app.js:127`
- **B07 (high)** The review tools do not use the locked SPINE questions. `apps/variants/resolution.py:4`
- **B20 (medium)** A changed answer does not reopen anything. `apps/guided/app.js:119`

## Direction

- **Top-down** shows: "Start by granting God Is. Ask what follows, and name every extra assumption."
- **Bottom-up** shows: "Start with what the other person grants. Keep God Is out until the climb reaches it."
- Nothing enforces either one. The heading "God Is, A0" also stays at the top of the page during a bottom-up review.

## SPINE through its own thirteen levels

This is my reading, not a tool's output.

| Level | Finding |
|---|---|
| 01 Foundation | The subject is the order of a written argument. |
| 02 Axiom | Grants that readers should be able to trace and challenge reasons. That does not need A0. |
| 03 Definition | "Order" has two senses: reading order and checking order. The specification separates them. |
| 04 Proposition | The defensible claim is "a useful fixed reading order". "The necessary order" is a different claim. |
| 05 Dependency | Axiom (02) needs the terms fixed at Definition (03), so a single pass is not enough. |
| 06 Derivation | No rule derives this sequence from A0. |
| 07 Evidence | None yet that SPINE catches more errors than another order. |
| 08 Support | The self-review and the specification share one source, so their agreement is not independent support. |
| 09 Challenge | Strongest objection: if levels can be revisited, the real structure is a graph and the order is presentation. |
| 10 Alternative | Toulmin's layout, or a dependency graph with free order. |
| 11 Interpretation | Reading the order as mirroring creation is an added premise and should be labeled as one. |
| 12 ORBITS check | Presentation stays fixed, evaluation may loop. The two are consistent when kept apart. |
| 13 Assessment | Justified as a fixed presentation standard. Unproven as uniquely correct. |

The shipped self-review reaches a similar conclusion and says so openly.
