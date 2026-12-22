# ORBITS: Operator Grammar (Obsidian plugin)

Run **"Map current note to the Operator Grammar"** (command palette or the ribbon icon) on any note. It finds the domains the note describes and fills the seven steps (possibility → selection → frame → irreversible record → boundary → failure → repair) for each, then writes `<note> - Operator Grammar.md` next to it.

Rules built in:
- every cell must **quote the note**, and code checks each quote (✓ found / ✗ not found);
- output is marked `mode: G-proposed`, an AI reading, not a finding;
- the repair column records **inside / outside**, which is the gate question;
- the API key lives only in the vault's plugin `data.json` (git-ignored).

Install: copy this folder to `<vault>/.obsidian/plugins/orbits-operator-grammar/`, enable it, and set your DeepSeek key in its settings.
