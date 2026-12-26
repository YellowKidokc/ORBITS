# ORBITS variant explorer

Open Explore.html from the extracted download. Select an item and edit its wording or withhold it with a reason. Combine multiple changes or restore individual items. Only applied edits count. Use Save variant before moving to another scenario. Export analysis includes the current model, paths, reasons and action history. Keep the files private if your inputs contain private material.

## Add a source or swap in a saved variant

1. Put a supported file directly in inputs. Use a new filename for each saved variant. Keep its original source file in place.
2. Double-click Rebuild.cmd on Windows, or run `python3 variants.py` with Python 3.10 or later. No packages or network required. From the repository, run this in apps/variants.
3. Open or refresh Explore.html. The build replaces that generated file. Check notices at the top for unsupported inputs, duplicate IDs or mismatched source fingerprints.

For another folder run `python3 variants.py my-folder -o my-report.html`. Use only trusted inputs. The report embeds all imported model data. Neither updated ratings nor publication happen automatically.

## Data formats

- Atlas trail JSON (orbits.atlas.trail.v1) creates one view per map, using claim nodes and their direct arrows. Open the Atlas itself for inference and historical event records.
- ORBITS record JSON (orbits.record.v1) loads Cases and links. “Depends on” is reversed for impact tracing. All relation kinds including proposals are traversed. Existing standing is historical.
- 7Q review JSON (orbits.7q.v1) shows forward, reverse and evidence input fields. Use the sevenq.py workbook adapter to generate it. Blank fields mean no response was supplied.
- UTF-8 Markdown and plain text expose each nonblank line as an item. No relationship is inferred.
- For other systems copy inputs/argument.json. Supply a unique model name, nodes with stable id, title, kind and text strings and edges of the form [upstream ID, downstream ID, relation]. Add arbitrary kinds such as Axiom, Interpretation or Test. Save as UTF-8 JSON.
- A saved orbits.variant.v1 lists proposed changes by ID. It binds to an exact model name and SHA-256 of the source file. Rebuild from the same unmodified file to load it. Recreating a graph or even changing line endings can change that fingerprint.

## Reading the comparison

Changed means an explicit substitution or withdrawal. Recheck means reachable from at least one changed item. Outside path means no recorded directed route from a change. It does not prove independence. One shortest path is shown per changed ancestor. Other route means some original zero-incoming item still reaches the selected item without traversing any edited items. Even one partial premise can create this route. It does not prove a full argument survives. A cycle without a starting node needs manual review.

Try the two Alarm rule scenarios. Both touch the same dependencies. Rephrasing the threshold preserves 10 V as qualifying. Excluding exactly 10 V leaves only 11 V qualifying, so the two-reading alarm would stay silent. This distinction requires a semantic check or an executable rule. The viewer only computes graph impact. No AI calls or truth scores are involved.

## Review a paper step by step

Select a claim, then **Review** and a numbered step. For an individual paper, load its ORBITS Case record or a custom model. The assessment belongs to the selected item and the complete current scenario. The 13 rows cover local checks and the assembled argument at step 12. A review status is a human judgment within a documented scope. “Wider evidence” means the named outside literature or other sources reviewed. It cannot establish universality by itself.

- Argue here for a novel or load-bearing inference. A citation to a related result leaves the new inference open.
- Cite and apply for a borrowed result. Record the source, paper passage and why the assumptions fit.
- Declare assumption when the conclusion is explicitly conditional. State the qualifier.
- Outside scope requires a reason the conclusion can stand without this issue.

Record Toulmin components and the competing arguments, burdens and proof standards used in a Carneades review. The software suggests an editorial action from the recorded statuses. It does not adjudicate the merits or implement a formal Carneades evaluator.

Reviews append to browser storage when available. Export analysis includes all current steps and their earlier reviews for this scenario. Save variant exports the edits only. Switching to a different variant will show a fresh review until you return to the same source, item and edits. A rebuilt file at another location may have separate browser storage. Keep exports private.
- Shared graph JSON (orbits.graph.v1) loads claims, their current answers and claim links. Replaced answers stay in the file.
