# Consilience Atlas change trail

Build a new standalone copy from the original “Consilience Atlas - the map.html” with Python 3. The builder targets that specific file's DOM and script structure. Keep the supplied source private. Run these commands in this directory with a fresh output filename.

```sh
python3 build.py "Consilience Atlas - the map.html" annotated.html
python3 smoke.py annotated.html
```

The optional browser test uses Python Playwright and Chromium. Set CHROMIUM if the browser is not on the path.

Select a node or a spine line and choose **Mark / record**. Mark a span in the current wording, enter a proposed revision or leave it unchanged. Click individual words in the comparison to flag them. **Substantial** flags the whole entry. Enter the reason, reviewer and source. Use **Follow up** to correct or revisit an entry. The next draft starts with the last saved wording. The original map and its assessments remain unchanged.

**Every change** searches all entries. **Save Atlas + trail** embeds a portable copy of the entries in the downloaded HTML. Browser storage can be cleared, restricted or shared by copies on the same origin. Back up regularly. This local log has no authenticated identities, tamper protection or multiuser synchronization. Both downloads may contain private source text.

**Export graph** generates JSON with nodes keyed by id and directed edges using source, kind and target. The atlas field identifies the original embedded dataset by SHA-256. Claim IDs include the map and original key. Spine inferences are nodes with from and to edges. Event edges include records, follows, reviews, cites, marks, measured, added and removed. Token positions are zero-based UTF-16 half-open ranges into was for removals and marks, or now for additions. The comparison uses bounded alignment, so long moves may produce extra insertions and deletions. Older changes retain their original before and after summaries. Their token differences describe those summaries. No semantic equivalence or change in standing is inferred.

## Python audit and independent reconstruction

Use the original uploaded HTML as the base. From the repository root, export a graph from **Every change** and run

```sh
python pipeline/atlas_review.py graph.json > audit.json
python apps/atlas-trail/build.py original.html shared.html graph.json
```

Open the new HTML and click a gold count. The Python audit compares the two recorded strings per event. Its offsets count Unicode code points. Old summaries need the underlying source versions for a document-level comparison. Newly typed entries have the immediate browser comparison. Rebuild from a fresh graph to add Python receipts. Only recorded events are available. No background filesystem monitoring or server is involved.

For a reverse inquiry, have someone independently describe the observations before revealing the target. Prepare a private cases.json keyed by the event ID from audit.json. For example, with hypothetical data

```json
{
  "REPLACE_WITH_EVENT_ID": {
    "event_digest": "REPLACE_WITH_EVENT_DIGEST",
    "observations": ["The lamp lights", "The bell sounds"],
    "independent": true,
    "forbidden": ["secret target"],
    "pool_complete": true,
    "candidates": [
      {"id":"a","family":"common switch","covers":[1,2],"basis":"circuit diagram A"},
      {"id":"b","family":"separate switches","covers":[1,2],"basis":"circuit diagram B"}
    ],
    "bridges": [{"level":"Isomorphism","tests":{}}],
    "why": [{"level":"causal","license":"current epistemic limit"}]
  }
}
```

Python enumerates inclusion-minimal sets of jointly compatible candidates covering all numbered observations, up to 16 candidates. Coverage and independence are supplied judgments. UNIQUE applies only to the supplied pool. Set class_only on a candidate when it describes a family. Omit pool_complete when the alternatives are unresolved. A forbidden phrase check cannot detect all conceptual leakage.

Each bridge test uses a passed boolean and a receipt. Use the test and showing names in atlas_review.py. Supply an inverse for isomorphism. Record each why level with question, reason, license and non_circular_reviewed, or record a break. A theological ground needs role and remaining questions. These checks assess documentation, leaving mathematical and philosophical validity for review.

```sh
python pipeline/atlas_review.py graph.json --cases cases.json --blind > blind.json
python pipeline/atlas_review.py graph.json --cases cases.json > local-review.json
```

Inspect the blind file before sending anything. Only if authorized, use --live with one case and DEEPSEEK_API_KEY. This transmits observations to DeepSeek and may incur charges. Keep peers.json to avoid repeated calls.

```sh
python pipeline/atlas_review.py graph.json --cases cases.json --live > peers.json
python pipeline/atlas_review.py graph.json --cases cases.json --peers peers.json > comparison.json
python apps/atlas-trail/build.py original.html reviewed.html graph.json cases.json peers.json
```

The reviewed HTML includes the private inputs and review receipts. Share only with authorized readers. The comparison reports category agreement only. Inspect the actual grounds separately. A future NLP reviewer can supply the same peer fields. Neither agreement nor an uploaded explanation changes Case standing.
