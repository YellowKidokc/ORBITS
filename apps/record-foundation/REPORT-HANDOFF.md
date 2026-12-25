# ORBITS Record Foundation report

Extract the entire ZIP and open apps/record-foundation/index.html. Keep its JS and CSS files together. No server or API key is needed.

1. In Read, select a word. Record the proposed meaning, reason, impact and affected fields. Each occurrence keeps its own history.
2. Open Report. Choose or create an argument, then use Review fields. The 13 fields describe the argument. Challenge, Alternative and Interpretation run in parallel.
3. Save HTML for a readable snapshot or Print / PDF for paper. Export the full session JSON before leaving or reloading to resume work. The HTML snapshot includes the original source.
4. A later word review flags linked fields, ORBITS check and Assessment for review across that source's arguments. Checks are manual entries. No independent verifier or automatic truth judgment is included.

## Integration notes

Based on YellowKidokc/ORBITS 7cc3319. This snapshot includes the local reader's six-domain alignment. Merge changes to index.html carefully if the reader has advanced. Preserve document identity, content hash, wordReviews and argumentLog. Test the original and revised reading independently before treating either as equivalent.

Run node test-word-map.cjs and python test-argument-report.py from apps/record-foundation. The browser test uses Python Playwright and Microsoft Edge. The catalog is generated from apps/paper-analysis/contracts/atom-index.json. Rebuild only from a full repository checkout.
