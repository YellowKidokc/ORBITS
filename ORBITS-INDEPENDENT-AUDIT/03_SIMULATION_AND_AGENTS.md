# Simulation and agents

| Capability | Status | Finding |
|---|---|---|
| Permission matrix, 108 combinations | VERIFIED | 72 / 32 / 4 reproduced from the rules. |
| Permission enforcement | PLACEHOLDER | Lookup text only. B06. |
| Gentle and harsh branches | PARTIAL | Texts differ at t4 and t5. State is prose, never a value. A second harsh answer reads the same as the first. |

| Classification | Reported | Reproduced |
|---|---:|---:|
| Permitted | 72 | 72 |
| Conditional | 32 | 32 |
| Prohibited | 4 | 4 |

The four prohibitions are AUTHORIZE and SETTLE, for Adversary and for None.

## Answers

| Question | Finding |
|---|---|
| Do conditional operations enforce conditions? | No. There is nowhere to supply authority. |
| Do prohibited operations prevent execution? | No operation executes at all. |
| Does changing the agent change the options? | No. All 12 are always listed. |
| Do branches differ? | Yes, in text at t4 and t5. |
| Does State propagate? | No. State is a sentence. |
| Does reset work? | Yes. It returns to t0 and keeps history. |
| Is history kept? | Until reload. |
| Do unknowns stay unknown? | Yes. A missing rule is coded to show "Held". |
| More than predetermined descriptions? | No. |

## Kinds of agent

| Kind | Operational? |
|---|---|
| Nine narrative agents | Names in a table |
| Formal operators | Descriptions of 12 operations |
| Programmed analysts | Yes: Cues, Relations, and the formal checker |
| Live AI | Code present, never run here |

**Worth a ruling:** the matrix permits "None" (a process without agency) eight of twelve operations, including RELATE. Confirm that is intended.

- **B06 (high)** Conditional and prohibited operations enforce nothing. `apps/guided/app.js:52`
