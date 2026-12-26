# Bits

The 13 SPINE levels are the handle. A bit is what goes in it. `python bits.py` lists the available bits. `python bits.py FILE.json` checks one.

| Bit | Kind | Where its content lives |
|---|---|---|
| spine-default | questions | `guided/spine.json` |
| review-questions | questions | `variants/questions-review.json` |
| kimi-report | questions | `guided/template.json` |
| epistemic | questions | `epistemic.json` here. A draft, version 0.1, not yet approved by David |
| word-by-word | method | `words.json` here |

To add a question set to every app, put its file in this folder and rebuild `guided`. To try one first, use **Load a question set** in SPINE.

```json
{"schema": "orbits.bit.v1", "id": "my-set", "version": "1", "name": "My set", "kind": "questions",
 "levels": [{"order": 1, "label": "Foundation", "questions": ["What is granted?"]}]}
```

A question set needs all 13 levels with their names and order. Each may ask several questions. Changing any question changes the fingerprint, so raise the version. Two different bits with the same id and version are refused.

A new question set adds no reasoning. A person or an AI still has to answer it. A new method needs code. The only method so far finds listed words.

The Independent review app asks whichever question set you choose. The Argument review app always uses SPINE.
