"""Build a Case board, tag table and shared record from locked source and proposed readings."""
import sys, json, html, csv, collections, pathlib, hashlib
from atom_catalog import candidates, catalog, classify_case, render_atoms
from case_review import assess, grade_index, impact_index, render_review, review_index, review_rows
DOC = sys.argv[1]
A = json.loads(pathlib.Path(f'out/{DOC}_anchors.json').read_text(encoding='utf-8'))
R = json.loads(pathlib.Path(f'out/{DOC}_deepseek.json').read_text(encoding='utf-8'))
span = {s['id']: s for s in A['spans']}
E = lambda s: html.escape(str(s))
ST = {'Supported': 'su', 'Supported, with limits': 'sl', 'Supported, contested': 'co', 'Argued': 'ar', 'Argued, contested': 'co',
      'Asserted': 'as', 'Asserted (support unverified)': 'as', 'Contested': 'co', 'Refuted': 're'}
def refs(ids): return ' '.join(f'<span class="ref" title="{E(span[i]["text"])}">L{span[i]["from"][0]}:W{span[i]["from"][1]}</span>' for i in ids if i in span)
title = {}
for s in A['spans']:
    title.setdefault(s['section'], None)
rp = A['reference_points']
raw = pathlib.Path(rp['locked_copy']).read_bytes()
if hashlib.sha256(raw).hexdigest() != rp['sha256']:
    raise ValueError("Locked source changed")
source = raw.decode('utf-8')
src_lines = source.split('\n')
for i, l in enumerate(src_lines):
    if l.startswith('## Q') and l[4:6].isdigit(): title[l[3:6].strip()] = l[3:].strip()
cards, rows, tally, per = [], [], collections.Counter(), {}
fn_count = collections.Counter()
reviews_file = pathlib.Path(f"out/{DOC}_reviews.json")
reviews = review_index(json.loads(reviews_file.read_text(encoding="utf-8")) if reviews_file.exists() else [])
template = []
links = [{**link, "from": sec+"."+link["from"], "to": sec+"."+link["to"], "type":link["type"]}
         for sec, group in R.items() for link in group.get("connections", [])]
edges = impact_index(links)
for sec in sorted(R):
    v = R[sec]; g = grade_index(v.get("grades", []))
    passages = {k:s["text"] for k,s in span.items() if s["section"] == sec}
    if v.get("source_sha256",rp["sha256"]) != rp["sha256"]:
        raise ValueError("Section belongs to another source")
    for r in v.get('rows', []):
        fn_count[r.get('function')] += 1
        for k in ('domain', 'question', 'evaluation_applies'):
            for val in r.get(k, []): rows.append(dict(address=r['id'], level='sentence', axis=k, label=val, mode='C', classifier='deepseek-chat'))
        rows.append(dict(address=r['id'], level='sentence', axis='function', label=r.get('function'), mode='C', classifier='deepseek-chat'))
    body, st_here = [], collections.Counter()
    for c in v.get('cases', []):
        key = sec+"."+c["id"]
        audit = assess(key, c, g[c["id"]], passages, rp["sha256"], reviews, edges)
        template.extend(review_rows(key,c,audit))
        c["assessment"] = audit
        c["atom_candidates"] = classify_case(c, passages)
        s, ind = audit["standing"], audit["source_keys"]; c['standing'] = s; tally[s] += 1; st_here[s] += 1
        rows.append(dict(address='+'.join(c.get('claim_sentences', [])), level='case', axis='case', label=f"{sec}.{c['id']}: {c.get('claim','')}", mode='G-proposed', classifier='deepseek-chat'))
        sup = ''.join(f'<li><b>{E(x.get("label",""))}</b> <i>{E(x.get("kind",""))}</i> {refs(x.get("sentences", []))}<br><span class="st">{E((g[c["id"]].get(k) or {}).get("source_type","ungraded"))}</span> '
                      + ' '.join(f'<span class="t">{n[0].upper()}{dict(yes="✓",partial="◑",no="✗").get((g[c["id"]].get(k) or {}).get(n),"?")}</span>' for n in ('cost','outsider','durable','checkable')) + '</li>'
                      for k, x in enumerate(c.get('support', [])))
        tst = ''.join(f'<li><b>{E(t.get("label",""))}</b> <i>{E(t.get("kind",""))} · {"stated falsifier, not met (claim is testable)" if t.get("kind")=="kill-condition" else E(t.get("effect",""))}</i> {refs(t.get("sentences", []))}</li>' for t in c.get('tests', []))
        lk = ''.join(f'<li>{E(l.get("type"))} → {E(sec)}.{E(l.get("to"))} <i>{E(l.get("why",""))}</i></li>' for l in v.get('connections', []) if l.get('from') == c['id'])
        body.append(f'<details class="case"><summary><span class="badge {ST.get(s,"as")}">{E(s)}</span> <b>{E(key)}</b> {E(c.get("claim",""))} <span class="n">{len(c.get("support",[]))} support · {ind} reviewed source keys · {len(c.get("tests",[]))} tests{" · ⚑ falsifiable" if any(t.get("kind")=="kill-condition" for t in c.get("tests",[])) else ""}</span></summary>'
                    f'<div class="body">{render_review(c,audit,passages)}{render_atoms(c["atom_candidates"])}<p class="n">claim at {refs(c.get("claim_sentences", []))}</p><div class="cols"><div><h4>Support</h4><ul>{sup or "<li>none</li>"}</ul></div><div><h4>Tests</h4><ul>{tst or "<li>none</li>"}</ul></div></div>{f"<h4>Connections (proposed)</h4><ul>{lk}</ul>" if lk else ""}</div></details>')
    per[sec] = st_here
    mini = ' '.join(f'<span class="badge {ST.get(k,"as")}">{n}</span>' for k, n in st_here.most_common())
    cards.append(f'<details class="q"><summary><b>{E(title.get(sec, sec))}</b> <span class="n">{len(v.get("cases",[]))} cases</span> {mini}</summary>{"".join(body)}</details>')
summary = ' '.join(f'<span class="badge {ST.get(k,"as")}">{E(k)} {n}</span>' for k, n in tally.most_common())
rp = A['reference_points']
page = f'''<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Case Board: ORBITS</title><style>
:root{{--bg:#faf7f0;--fg:#222;--mut:#888;--line:#e4dccb;--card:#fff}}@media(prefers-color-scheme:dark){{:root{{--bg:#17161a;--fg:#e8e6e1;--line:#2c2a30;--card:#1f1e23}}}}
body{{background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,sans-serif;max-width:1000px;margin:0 auto;padding:16px}}h1{{font-family:Georgia,serif}}
.q{{border-bottom:1px solid var(--line);padding:6px 0}}.q>summary{{cursor:pointer;font-size:16px}}.case{{background:var(--card);border:1px solid var(--line);border-radius:8px;margin:6px 0 6px 18px;padding:6px 10px}}
.case summary{{cursor:pointer}}.n,i{{color:var(--mut);font-size:.85em;font-weight:400}}.badge{{display:inline-block;border-radius:999px;padding:0 8px;font-size:12px;color:#fff;margin-right:3px}}
.su{{background:#2e8b57}}.sl{{background:#7a9a3a}}.co{{background:#c07a12}}.ar{{background:#5a6b8c}}.as{{background:#888}}.re{{background:#c0392b}}
.cols{{display:grid;grid-template-columns:1fr 1fr;gap:14px}}@media(max-width:640px){{.cols{{grid-template-columns:1fr}}}}ul{{padding-left:18px}}
.ref{{font:11px monospace;color:var(--mut);border-bottom:1px dotted;cursor:help}}.st{{font-size:12px;background:#7b4fb022;border-radius:4px;padding:0 5px}}.t{{font:12px monospace;margin-right:3px}}
</style></head><body><h1>Case Board: {E(rp["title"])}</h1>
<p class="n">Locked source sha256 {rp["sha256"][:12]} · {A["words"]} words anchored by line:word + quote · {len(A["spans"])} sentence spans · {sum(len(v.get("cases",[])) for v in R.values())} cases</p>
<p>{summary}</p><p class="n">Cases and connections are AI proposals (G) until reviewed. Only fully checkable sources reviewed for this exact claim can count as direct support. Truth checks remain separate. Coordinates (L line : W word) open the exact sentence on hover. Tests: C cost · O outsider · D durable · C checkable.</p>
{"".join(cards)}</body></html>'''
pathlib.Path(f'out/{DOC}_case_board.html').write_text(page, encoding='utf-8')
with open(f'out/{DOC}_tag_table.csv', 'w', newline='', encoding='utf-8-sig') as f:
    w = csv.DictWriter(f, fieldnames=['address','level','axis','label','mode','classifier']); w.writeheader(); w.writerows(rows)
print('cases', sum(tally.values()), dict(tally)); print('sentence functions', dict(fn_count)); print('rows', len(rows))

# Preserve exact source bytes and omit private local filesystem paths.
record = {
    "schema": "orbits.record.v1", "atom_registry": catalog()["registry"], "run_id": DOC,
    "source": {"title": rp["title"], "text": source},
    "reference_points": {k: rp[k] for k in ("title","doc_id","first_heading","last_heading","sha256")},
    "anchors": json.loads(pathlib.Path(f"out/{DOC}_words.json").read_text(encoding="utf-8")),
    "rows": [], "cases": [], "links": [], "grades": [], "reviews": [reviews[r["binding"]] for r in template if r["binding"] in reviews]
}
classifications = {}
for sec, result in R.items():
    for row in result.get("rows", []):
        classifications[row["id"]] = {key:row[key] for key in
            ("domain","question","function","evaluation_applies") if key in row}
    for case in result.get("cases", []):
        record["cases"].append(dict(case, id=f"{sec}.{case['id']}", mode="G",
                                    status="proposed", evaluation="not_checked"))
    for edge in result.get("connections", []):
        record["links"].append({**edge, "from":f"{sec}.{edge['from']}", "to":f"{sec}.{edge['to']}",
                                "mode":"G","status":"proposed"})
    for grade in result.get("grades", []):
        record["grades"].append(dict(grade, case=sec+"."+grade["case"].split()[0].strip("#"), mode="C"))
for sentence in A["spans"]:
    row = dict(sentence, mode="E", atom_candidates=candidates(sentence["text"]))
    if sentence["id"] in classifications:
        row["classification"] = dict(classifications[sentence["id"]], mode="C")
    record["rows"].append(row)
pathlib.Path(f"out/{DOC}.orbits.json").write_text(json.dumps(record,ensure_ascii=False),encoding="utf-8")
pathlib.Path(f"out/{DOC}_review_template.json").write_text(json.dumps(template,indent=2,ensure_ascii=False),encoding="utf-8")
