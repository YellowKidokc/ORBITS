# ORBITS as atoms

Built by `build_orbits_atoms.py` from Kimi's ORBITS sources (read-only). Every atom is **extracted (E)**, status REVIEW_REQUIRED, with source path + sha256.

| Atom type | Count |
|---|---|
| catalog_term | 2793 |
| lens_sense | 66 |
| story_state | 12 |
| rule | 8 |
| lens | 6 |
| truth_kind | 5 |
| gate | 4 |
| system | 1 |

Edges pointing to atoms not (yet) present: 0 (e.g. catalog topics without a sense atom; review list).

## Open for the crew
- The 12 *operations* and any lens senses not in the reference JSON are not yet extracted: add their source and rerun.
- Rules R5/R7 are absent from grammar.json (only R1–R4, R6, R8–R10 exist). Confirm whether they were retired or never written.
- Every atom is E (what the sources say). Promoting any to canon is David's call.
