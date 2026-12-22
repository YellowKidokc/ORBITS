# ORBITS

Classification and analysis system for David Lowe's Theophysics / faiththruphysics.com papers: read a paper, anchor every word, classify every sentence, build **Cases** (claim + support + tests + computed standing), and show it all in readable views.

| Folder | What | Built by |
|---|---|---|
| `apps/record-foundation/` | ORBITS Record Foundation, Build 1: single-file record engine, locked sources, anchors, fixtures and gates | Kimi |
| `apps/paper-analysis/` | Repeatable Paper Analysis: React + Node API + DB, a 4-stage schema-validated AI run (Survey → ORBITS → Adversarial → Synthesis) | Kimi |
| `apps/workbench-blue/` | ORBITS Workbench (the blue one): six lenses, states, gates, catalog. To become person-oriented | Kimi |
| `pipeline/` | Python: lock + coordinate anchors → DeepSeek passes (classify / cases / grade) → Case board with computed standing | Claude |
| `docs/standard/` | The classification standard: 21 labels, modes E/C/G/V, anchors, Cases. **`04_CORE_STANDARD_v1.md` is current.** | David + crew |
| `docs/notes/` | Review notes and Build-2 suggestions | Claude |

**Start here: `CODEX_HANDOFF.md`.**

## Running locally

Start with [Research Studio setup](apps/paper-analysis/README.md) and the [shared record, Python and Cloudflare notes](docs/ORBITS_LOCAL.md). CODEX_HANDOFF.md describes the original implementation goals.
