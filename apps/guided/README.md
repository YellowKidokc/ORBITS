# ORBITS Guided Orders

Open index.html and choose Start with God. Each of the six chapters has a short synthetic audio introduction. Chapter six opens Simulation. The top tabs also open Simulation and SPINE directly.

Simulation uses the original Human Agent timeline and permission matrix. It displays a rule for each role and operation. A conditional result stays held until you state an authority, which is recorded as unverified. The story uses the same matrix. If SELECT is not permitted for the person, the choice stops. It does not contact AI services or verify external authority.

SPINE includes the fixed original questions and a separate editable self-review. Use Your argument for a blank draft. Changing direction changes the starting instruction. It does not derive answers. Edits and session history are kept in this browser until you choose Start over or clear site data. Anyone using this browser profile can read them. Download JSON to back up or move your work, and Open saved review to load it again. Work in one tab at a time. Changing an answer marks every later answer for a recheck until you edit it or choose Still holds. A bottom-up review warns when “God Is” appears before the assessment.

Source is ORBITS.html from the uploaded Kimi archive, preserved as source.html. Rebuild with `python build.py`. It uses the adjacent review_loops fonts and the recorded introductions. Add `--audio` to record them again with FFmpeg and flite, or `--packages FOLDER` to write the ZIP files. Run test.py, test_paper.py, test_repairs.py and test_graph.py from this folder with Playwright, jsonschema and Chromium. Set CHROMIUM if the browser is not on the path.

## Multi-page reports

Open index.html in Chrome or Edge. Choose SPINE, Simulation, or Run review + JSON and select Print report. The Print report tab also accepts saved JSON from these three, from Argument review (apps/review_loops) and from Independent review (apps/dual_review). Select Open report, then Print / PDF. Choose All pages and your printer or Save as PDF. To avoid browser URLs on the page, turn off browser headers and footers.

Save HTML keeps a standalone interactive copy. Report JSON creates the integrated/0.2 envelope for the Kimi report's Import control. Source holds the paper when the record has one. Edits appear under Change log and rulings under Decision history. The last Change log line is a fingerprint of the report, so a later change to any answer is noticed on import. This catches accidents. It does not prove who made the file. Check it for private material before sharing. Unanswered levels remain open. Simulation records appear under Evidence. Printing does not run external analysis.

## Question sets and the shared graph

SPINE has a **Question set** menu. The 13 levels never change. A set changes only what is asked at each level. The four built-in sets are SPINE (the default), the review apps' earlier questions, Kimi's report questions and Epistemic. Answers to each set are kept apart, so swapping back restores them. **Download this set** gives you a file to edit. Change its id or raise its version, then use **Load a question set**. A file that adds, drops, renames or reorders levels is refused. See [../bits](../bits/README.md).

**Check words** runs the word-by-word bit. It lists the words that can change a claim and a question for each. It judges nothing.

**Graph** keeps every answer with its reader, question set, claim wording, paper passage and the earlier answers it relied on. An edited answer is a new entry that names the one it replaces. The page then shows

- answers to recheck, because something they relied on changed, was withdrawn or was reworded
- findings that differ at one level, until someone records a ruling with a name and a reason
- claims that support each other in a circle

Only recorded findings are compared. The page cannot tell whether two pieces of free text disagree. “Relied on” means the earlier levels answered with the same set by the same reader. It does not show that the reasoning used them. Findings from Argument review (Supported, Broken) and the other apps (Resolved, Unresolved) use different words and are not compared with each other.

**Axioms.** A paper may have several. Grant a claim as an axiom and it is numbered A1, A2 and so on. “God Is” is always A0, and every other axiom rests on it (David's ruling, 2026-12-26). **Top-down** applies that rule, so setting A0 aside takes the rest with it. **Bottom-up** uses only the links people recorded, so God Is stays out until someone warrants and links it. The rule is never written into the record or shown as something a paper said. The same axiom cannot be granted twice. Set axioms aside to see which claims lose something they depend on and which lose only support. Notes flag an axiom that is also argued for, an axiom nothing rests on, axioms recorded as contradicting each other and claims tied to no axiom. All of this follows the links people recorded. It does not test whether an axiom is true or whether a link is right. **Show several axioms on one paper** loads the example in axioms.json. Claude chose its axioms and links. The paper does not label them.

**Add saved files** accepts graphs, SPINE reviews, Argument reviews, Independent reviews and orbits.record.v1 records. Loading a file twice adds nothing. A file that changes an existing entry is refused. **Print this claim** and **Print every claim** use the Kimi report. **Nodes and edges** exports the source, kind and target shape used by the Atlas trail. Nothing is sent to the Atlas itself.

The graph stays in this browser. Other apps reach it only when you add their files. Download it to keep a copy. It has no login, so names are as typed.

The worked example uses one paper with two sets. One reading is the prepared ChatGPT example. The other is by Claude, written after reading the first, so the two are not independent.

kimi/render.py and kimi/migrate.py are Kimi's own report checker, unchanged. test_graph.py and test_repairs.py run our reports through it. To use it, put both files beside shell.html and schema.json, install jsonschema and run `python render.py report.json`.
