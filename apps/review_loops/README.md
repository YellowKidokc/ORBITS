# ORBITS · Review loops
## Default · Run to a gap

The default indexes words as observations without assigning readings. Each marked span is one argument. If nothing is marked the whole paper is one argument. The two example buttons show an automatic run and a prose review. Use Detailed review to require individual forks and all 13 wording checks.

The following controlled examples complete automatically, one per run.

    Same day. Aaron at 12:14. June at 12:15. Conclusion: Aaron before June.
    Premise: P. Premise: P -> Q. Conclusion: Q.
    Premise: G. Premise: M. Premise: G & M -> R. Conclusion: R.

The first grammar accepts a shared day with event names consisting of single identifiers, 24-hour HH:MM and before or after. The second uses up to 12 distinct uppercase single-letter propositions, ! for negation and -> for material implication. Every valuation is tested. Use a consistent clock, event identity, day and symbol meaning across arguments. Only the consequence under these assumptions is checked. One conclusion per block. No support for unrestricted automatic prose interpretation.

If unsupported, the app shows a gap with a reason. A reviewer can document a judgment or hold. The other arguments are processed independently. Pair observations are prepared automatically. Combined findings are available after the local decisions. Compatible checks of the same formal kind are recomputed together. Mixed or manually assessed arguments require joint review. A single argument has no pair check. Prior saved decisions in this edition resume without asking again. Changed inputs require a fresh run. Word observations and unchecked rungs are never graded as support. JSON version 3 is the default, and version 2 detailed reviews still open.

## Detailed review

See Wording.md for the four required questions at each local and global rung.


## Start on Windows

Extract the ZIP before opening it. Open Review.html in current Edge or Chrome for a self-contained review. Start.cmd uses Python 3.10+ when available to add a local search API at http://127.0.0.1:8776/ and otherwise opens Review.html. Keep the console open while using the API. No pip packages, Desktop Commander or cloud login are required for local review.

The instructions below describe Detailed review.

1. Paste a paper, open .txt or .md, or use the short two-fathers example. Mark each complete argument explicitly. Select through the punctuation so that the remaining sentence is visible. One per paragraph treats each nonempty line as one argument. Check all marks and edit titles before starting. A paragraph can contain more than one argument. Overlap is allowed.
2. The browser indexes registered expressions by sentence. The first unresolved expression stops each argument's decision queue. The whole marked sentence appears. Compare two possible readings and their effects on the argument. State why one is justified or why both are equivalent. If the term is irrelevant, choose Irrelevant and give a reason. No invented alternative is needed for a false match. Use Save & stay here for uncertainty. Record advances one decision. No button approves a batch.
3. Search the paper at any stop. In local Python mode, Search argument API searches 112 existing microtexts by literal substring. If no match is useful, research separately and cite a source in the reason. No private query is sent outside your PC. This is a fixed snapshot. No automatic external research or AI is running.
4. Complete the 13 local questions for each argument. Changing queues does not resolve paused checks. Combined review requires all local queues, then a check of each pair and 13 questions across the whole paper. Broken and conditional are findings. Final completion means every check received a decision. It does not imply agreement or truth.
5. Under Decision trail open any decision and click Correct from here. Explain the mistake. All subsequent decisions in that queue and combined findings reopen. Other arguments keep their records. The original decisions remain in All events. Corrections return as reminders on the same expression or rung. These are reminders, never learned automatic rulings or model training.
6. Export JSON before closing, moving or replacing the review. The export includes your paper, interpretations, holds, corrections and prior findings. Use Open JSON in the same edition and browser family to replay the record. Stored decisions and correction notes are private only to the extent of your browser profile. Do not share the file publicly. Only one current review is cached per edition and browser origin. Drafts require a saved hold or decision. Clear site storage to erase local reminders.

## Publication

The separate Cloudflare upload ZIP contains only index.html. In the Cloudflare dashboard choose Workers & Pages, create a Pages project using direct upload and upload that ZIP. The public edition uses 152 starter expressions. Never upload the full Windows ZIP. If using Wrangler instead, run Publish.cmd from the extracted folder. This installs Wrangler via npx, opens Cloudflare OAuth, displays the selected account and deploys only public/index.html as orbits-review-loops. Requires a modern Node.js LTS (22.19+). Do not deploy over an unrelated Worker with the same name. Reviews stay in browser storage, with no remote database or cross-device login. Export before changing devices. Load the matching Lexicon.json locally before opening Full reviews in the starter app. See Wording.md.

## Technical notes

The full edition indexes 633 distinct literal forms. Matches use case-insensitive Unicode boundaries and group overlaps, keeping every underlying hit. Offsets use JavaScript UTF-16 code units with exclusive ends. Sentence segmentation uses Intl.Segmenter. Abbreviations, partial selections, missing vocabulary, and idioms need human checks. No inferred meaning, source authority, assignment of argument boundaries, or adjudication. The scanner precomputes positions, while judgments are gated one at a time. This is a review tool, not a secure audit database.

Review.html and Lexicon.json are private build outputs and are not in the repository. In a fresh clone run `python build.py` first. Until then desktop.py serves the starter edition. The build uses the sibling argument_lab registry when present and the 13 questions from guided/spine.json. Without that registry the public page keeps its pinned lexicon digest. Reviews saved with the earlier questions reopen with those questions. The browser tests need Playwright and Chromium. Set CHROMIUM if the browser is not on the path. Run python test_run.py for the default mode. Run node verify.cjs for transitions and python test_ui.py in the development environment with Playwright and Chromium for both viewport tests. The packaged desktop.py uses the supplied adjacent corpus.json. The Windows launcher scripts are supplied for use on Windows. Development checks ran on Linux.

Local API data from Andreas Peldszus and Manfred Stede, An annotated corpus of argumentative microtexts (2015). English XML reorganized into JSON, indexed and annotated. Corpus and adaptations CC BY-NC-SA 4.0, noncommercial. See Corpus-LICENSE.txt and https://github.com/peldszus/arg-microtexts . The public app excludes the corpus and the private workbook.
