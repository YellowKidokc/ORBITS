# ORBITS Argument Lab

The public checkout uses starter/ for the registry and corpus. Run python export.py to generate local reports. The workbook extracts and their reports stay local. Statistics below describe the full local edition.

Open Report.html offline. Click a structure ID to inspect the corresponding arguments and source links. Report.pdf is the four-page print edition for this pinned run. Filter Register.xlsx for all terms, annotations, exact passages, source leads and tests. No cloud account required.

## Local API

Use Python 3.10 or later. On Windows open Start.cmd, or run python server.py --open from this folder. The server binds only to 127.0.0.1:8765. The command line stays open until Ctrl+C. The Python runtime needs no pip packages. Run python verify.py for a local self-check. The browser report is a snapshot, independent of the server.

- GET /stats returns the full snapshot counts.
- GET /operators?q=only returns candidate records by substring. Omit q for the full registry in index order.
- GET /arguments?q=G825a30ff searches document IDs, structure IDs, topics and English text by literal substring. Try tuition or school. No matches means no hits in this corpus.
- GET /invariants returns all structural groups, propositional truth tables and the six manually encoded standard forms with test variants.
- POST /scan with application/json and {"text":"Only Mary left."} returns hits. entries contains zero-based registry indices. Includes nested hits.
- POST /compare with {"before":"He may leave.","after":"He must leave."} returns original strings, changed tokens and candidate operators. Combined limit 4,000 characters. Meaning stays unreviewed. Offsets are Unicode code points, zero-based, end excluded.
- POST /import with {"format":"kialo","text":"1. Motion\n1.1. Pro: Reason\n1.2. Con: Objection"} reads a numbered English subset, one statement per line. Other lines including continuations are ignored. Verify count and text against your authorized export. For args.me use format args and text containing a serialized JSON object with arguments, each with id, conclusion and premises containing text and optional stance. Both adapters have fixture tests only. All POST requests are transient and capped at 100 KB. Imported data does not enter corpus statistics automatically.

Example for Python clients

    import urllib.request as http, json
    host = "http://127.0.0.1:8765"
    print(json.load(http.urlopen(host + "/stats")))
    pair = {"before":"Only Mary left.", "after":"Mary left."}
    req = http.Request(host + "/compare", json.dumps(pair).encode(), {"Content-Type":"application/json"})
    print(json.load(http.urlopen(req)))

## Corpus and boundaries

The GitHub REST download in lab.py was tested for the pinned commit in corpus.json. Running python lab.py regenerates that snapshot from the publisher archive. An optional local ZIP path permits offline regeneration. The English XML is parsed into exact text segments, roles and links. Element IDs are local to a document. Segmentation links remain available in JSON. Non-segmentation links become nodes whose children include their source and any links attacking or extending them. The signature sorts children recursively from the unique central claim and retains node roles and relation types. This implementation supports these rooted trees only. Grouping uses full signatures. Short hashes serve as display IDs.

The formal controls use all valuations, not a learned natural-language parser. Profiles store [text status, author duty] in 13-rung order from the two saved ORBITS scripts in checks. Rewrites change premise order and conclusion wording together. Contrast edits are artificial and may change multiple tokens. No assessment of the original authors' truth, motives, or global validity follows from these tests.

registry.json combines 16 starter categories and extensions, research examples, SEMANTIC_BUCKETS and 10 literal *_TERMS sheets. Weighted COHERENCE_TERMS, other specialized workbook tables and regex tables are outside the literal scan. ORBITS_OPERATORS describes agents and is retained separately. Rebuild with python registry.py workbook.xlsx notes.txt using the original supplied layout. Candidate prefixes and constructions require linguistic review. No stemming, automatic scope resolution or sense selection. The 17 benchmark entries reproduce the supplied research leads. They have not been independently licensed or run. For report regeneration install openpyxl and playwright with Chromium, then run python export.py. Narrative numbers in template.html describe the pinned snapshot only.

## Network options

See sources.json for all six requested leads and the working corpus. The workspace proxy blocked the six sites. This says nothing about service uptime. No new account or billing was activated. An optional experimental command python server.py lookup "free will determinism" sends the query to args.me. Confirm its API URL, schema, pricing and terms before use. No Kialo scraping. No bypass or proxying of the blocked sites.

Optional Cloudflare Worker, undeployed. It serves the four GET routes from bundled JSON behind a bearer token. Responses wrap result and credit. Local Node request tests covered authorization and route status. No third party requests or writes. Deployment uploads both registry.json (including workbook content) and corpus.json to Cloudflare. Only deploy with permission to host these materials for a noncommercial purpose. In a configured Wrangler project use npx wrangler deploy then npx wrangler secret put ORBITS_TOKEN with a strong random secret. Access is denied while the secret is unset. Use Authorization: Bearer <token> over HTTPS. Review Cloudflare usage limits and pricing before deployment.

## Attribution

Andreas Peldszus and Manfred Stede. An annotated corpus of argumentative microtexts. First European Conference on Argumentation, Lisbon, June 2015.
https://github.com/peldszus/arg-microtexts/tree/6707c133de713130cabe647f2f218681d65fdc15

Corpus and adaptations (English XML converted to JSON, grouped, indexed and annotated) are CC BY-NC-SA 4.0. Keep attribution, mark changes, use noncommercially and share adaptations alike. See Corpus-LICENSE.txt and https://creativecommons.org/licenses/by-nc-sa/4.0/. This license does not grant rights to separate private workbook materials.
