# Lexicon and invariance

| Capability | Status | Finding |
|---|---|---|
| Invariance testing | PARTIAL | argument_lab has hand-built formal variants. Nothing tests a paper's own rewording. B16. |
| Private lexicon (633 forms) | BLOCKED | The registry and workbook are not in the repository. |
| Starter lexicon matching | VERIFIED | All 22 probe words were found, including "correlates", which has only a generic question. |
| Stopping when unsupported | VERIFIED | review_loops left every ordinary-prose argument open. The exception is B01. |

The public edition holds 152 distinct expressions. The full edition's 633 cannot be checked without `registry.json` and the workbook.

review_loops finds a consequential word, shows the whole sentence, asks for two readings and their effects, and stops. The person does the interpreting.

## Does the assessment change when meaning changes?

Python readers in dual_review.

| Pair | Before | After | Any label changed |
|---|---|---|---|
| all/some | All systems passed the test. | Some systems passed the test. | yes |
| must/may | The valve must close. | The valve may close. | **no** |
| necessary/sufficient | Oxygen is necessary for fire. | Oxygen is sufficient for fire. | yes |
| before/after | Aaron arrived before June. | Aaron arrived after June. | **no** |
| proves/suggests | The data proves the claim. | The data suggests the claim. | yes |
| causes/correlates | Smoking causes cancer. | Smoking correlates with cancer. | **no** |
| is/resembles | Grace is a force. | Grace resembles a force. | yes |
| only | Only Mary left. | Mary left. | **no** |
| unless | The alarm sounds unless power fails. | The alarm sounds if power fails. | yes |
| except | All samples except one passed. | All samples passed. | yes |
| never | The seal never leaks. | The seal leaks. | yes |
| not | The premise is not true. | The premise is true. | **no** |

A "yes" is weak evidence. The label moved because a listed word appeared or vanished, not because the meaning was understood.

## Does it stay the same when meaning is preserved?

| Pair | Before | After | Held steady |
|---|---|---|---|
| active/passive | The committee rejected the proposal because the data was incomplete. | The proposal was rejected by the committee because the data was incomplete. | yes |
| because/since | The road is wet because it rained. | The road is wet, since it rained. | **no** |
| therefore/so | It rained. Therefore the road is wet. | It rained. So the road is wet. | **no** |
| synonym | We assume the clock is accurate. | We take the clock to be accurate. | **no** |
| contrapositive | If it rains, the road is wet. | If the road is not wet, it does not rain. | yes |
| all/every | All samples passed. | Every sample passed. | yes |
| only if | The alarm sounds only if the door is open. | If the alarm sounds, then the door is open. | **no** |

**The governing invariance principle is not met.** Changes trace to word lists in `cues.py` and `relations.py`. "Since" is not in the Cues lists, for example, while "because" is.

In review_loops the principle holds inside the formal grammar: "Aaron before June" and "June after Aaron" both pass, as do an implication and its contrapositive. Ordinary prose stays open in either wording.

- **B11 (medium)** Rebuilding without the private registry changes the public page. `apps/review_loops/build.py:30`
- **B15 (high)** The Python readers give nonsense passing labels. `apps/dual_review/cues.py:28`
- **B16 (high)** Meaning-preserving rewording changes the assessment. `apps/dual_review/cues.py:8`
