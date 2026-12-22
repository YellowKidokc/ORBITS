"""Step 3 (no AI): aggregate into one Case board + tag table. Standing computed here only."""
import sys, json, html, csv, collections, pathlib
DOC = sys.argv[1]
A = json.loads(pathlib.Path(f'out/{DOC}_anchors.json').read_text(encoding='utf-8'))
R = json.loads(pathlib.Path(f'out/{DOC}_deepseek.json').read_text(encoding='utf-8'))
span = {s['id']: s for s in A['spans']}
E = lambda s: html.escape(str(s))
WEAK = {'discovery only', 'ministry/secondhand'}
def qualifies(gr): return bool(gr) and gr.get('checkable') not in ('no', 'unknown', None) and (gr.get('source_type') or '').lower() not in WEAK
def standing(c, g):
    sup, all_tests = c.get('support', []), c.get('tests', [])
    kills = [t for t in all_tests if t.get('kind') == 'kill-condition']   # a stated falsifier, NOT a met one
    tests = [t for t in all_tests if t.get('kind') != 'kill-condition']
    good = [k for k, x in enumerate(sup) if x.get('kind') not in ('argument', 'proof') and qualifies(g.get(k))]
    args = [x for x in sup if x.get('kind') in ('argument', 'proof')]
    indep = len({(g.get(k) or {}).get('independence_key', '').lower() for k in good} - {''})
    weak = any(t.get('effect') == 'weakens' for t in tests)
    if any(t.get('effect') == 'refutes' for t in tests): return ('Refuted' if not good else 'Contested'), indep
    if good: return ('Supported, contested' if weak else 'Supported, with limits' if tests else 'Supported'), indep
    if args: return ('Argued, contested' if weak else 'Argued'), indep
    if sup: return 'Asserted (support unverified)', indep
    return 'Asserted', indep
ST = {'Supported': 'su', 'Supported, with limits': 'sl', 'Supported, contested': 'co', 'Argued': 'ar', 'Argued, contested': 'co',
      'Asserted': 'as', 'Asserted (support unverified)': 'as', 'Contested': 'co', 'Refuted': 're'}
def refs(ids): return ' '.join(f'<span class="ref" title="{E(span[i]["text"])}">L{span[i]["from"][0]}:W{span[i]["from"][1]}</span>' for i in ids if i in span)
title = {}
for s in A['spans']:
    title.setdefault(s['section'], None)
src_lines = pathlib.Path(A['reference_points']['locked_copy']).read_text(encoding='utf-8').split('\n')
for i, l in enumerate(src_lines):
    if l.startswith('## Q') and l[3:5].isdigit(): title[l[3:6].strip()] = l[3:].strip()
cards, rows, tally, per = [], [], collections.Counter(), {}
fn_count = collections.Counter()
for sec in sorted(R):
    v = R[sec]; g = collections.defaultdict(dict)
    for x in v.get('grades', []): g[str(x.get('case', '')).split()[0].strip('#')][x.get('support_index')] = x
    for r in v.get('rows', []):
        fn_count[r.get('function')] += 1
        for k in ('domain', 'question', 'evaluation_applies'):
            for val in r.get(k, []): rows.append(dict(address=r['id'], level='sentence', axis=k, label=val, mode='C', classifier='deepseek-chat'))
        rows.append(dict(address=r['id'], level='sentence', axis='function', label=r.get('function'), mode='C', classifier='deepseek-chat'))
    body, st_here = [], collections.Counter()
    for c in v.get('cases', []):
        s, ind = standing(c, g[c['id']]); c['standing'] = s; tally[s] += 1; st_here[s] += 1
        rows.append(dict(address='+'.join(c.get('claim_sentences', [])), level='case', axis='case', label=f"{sec}.{c['id']}: {c.get('claim','')}", mode='G-proposed', classifier='deepseek-chat'))
        sup = ''.join(f'<li><b>{E(x.get("label",""))}</b> <i>{E(x.get("kind",""))}</i> {refs(x.get("sentences", []))}<br><span class="st">{E((g[c["id"]].get(k) or {}).get("source_type","ungraded"))}</span> '
                      + ' '.join(f'<span class="t">{n[0].upper()}{dict(yes="✓",partial="◑",no="✗").get((g[c["id"]].get(k) or {}).get(n),"?")}</span>' for n in ('cost','outsider','durable','checkable')) + '</li>'
                      for k, x in enumerate(c.get('support', [])))
        tst = ''.join(f'<li><b>{E(t.get("label",""))}</b> <i>{E(t.get("kind",""))} · {"stated falsifier, not met (claim is testable)" if t.get("kind")=="kill-condition" else E(t.get("effect",""))}</i> {refs(t.get("sentences", []))}</li>' for t in c.get('tests', []))
        lk = ''.join(f'<li>{E(l.get("type"))} → {sec}.{E(l.get("to"))} <i>{E(l.get("why",""))}</i></li>' for l in v.get('connections', []) if l.get('from') == c['id'])
        body.append(f'<details class="case"><summary><span class="badge {ST.get(s,"as")}">{E(s)}</span> <b>{sec}.{c["id"]}</b> {E(c.get("claim",""))} <span class="n">{len(c.get("support",[]))} support · {ind} indep · {len(c.get("tests",[]))} tests{" · ⚑ falsifiable" if any(t.get("kind")=="kill-condition" for t in c.get("tests",[])) else ""}</span></summary>'
                    f'<div class="body"><p class="n">claim at {refs(c.get("claim_sentences", []))}</p><div class="cols"><div><h4>Support</h4><ul>{sup or "<li>none</li>"}</ul></div><div><h4>Tests</h4><ul>{tst or "<li>none</li>"}</ul></div></div>{f"<h4>Connections (proposed)</h4><ul>{lk}</ul>" if lk else ""}</div></details>')
    per[sec] = st_here
    mini = ' '.join(f'<span class="badge {ST.get(k,"as")}">{n}</span>' for k, n in st_here.most_common())
    cards.append(f'<details class="q"><summary><b>{E(title.get(sec, sec))}</b> <span class="n">{len(v.get("cases",[]))} cases</span> {mini}</summary>{"".join(body)}</details>')
summary = ' '.join(f'<span class="badge {ST.get(k,"as")}">{E(k)} {n}</span>' for k, n in tally.most_common())
rp = A['reference_points']
page = f'''<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Case Board: 26 Questions</title><style>
:root{{--bg:#faf7f0;--fg:#222;--mut:#888;--line:#e4dccb;--card:#fff}}@media(prefers-color-scheme:dark){{:root{{--bg:#17161a;--fg:#e8e6e1;--line:#2c2a30;--card:#1f1e23}}}}
body{{background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,sans-serif;max-width:1000px;margin:0 auto;padding:16px}}h1{{font-family:Georgia,serif}}
.q{{border-bottom:1px solid var(--line);padding:6px 0}}.q>summary{{cursor:pointer;font-size:16px}}.case{{background:var(--card);border:1px solid var(--line);border-radius:8px;margin:6px 0 6px 18px;padding:6px 10px}}
.case summary{{cursor:pointer}}.n,i{{color:var(--mut);font-size:.85em;font-weight:400}}.badge{{display:inline-block;border-radius:999px;padding:0 8px;font-size:12px;color:#fff;margin-right:3px}}
.su{{background:#2e8b57}}.sl{{background:#7a9a3a}}.co{{background:#c07a12}}.ar{{background:#5a6b8c}}.as{{background:#888}}.re{{background:#c0392b}}
.cols{{display:grid;grid-template-columns:1fr 1fr;gap:14px}}@media(max-width:640px){{.cols{{grid-template-columns:1fr}}}}ul{{padding-left:18px}}
.ref{{font:11px monospace;color:var(--mut);border-bottom:1px dotted;cursor:help}}.st{{font-size:12px;background:#7b4fb022;border-radius:4px;padding:0 5px}}.t{{font:12px monospace;margin-right:3px}}
</style></head><body><h1>Case Board: {E(rp["title"])}</h1>
<p class="n">Locked source sha256 {rp["sha256"][:12]} · {A["words"]} words anchored by line:word + quote · {len(A["spans"])} sentence spans · {sum(len(v.get("cases",[])) for v in R.values())} cases</p>
<p>{summary}</p><p class="n">Cases and connections are AI proposals (G) until reviewed. Standing is computed from graded support and tests, never by the AI. Coordinates (L line : W word) open the exact sentence on hover. Tests: C cost · O outsider · D durable · C checkable.</p>
{"".join(cards)}</body></html>'''
pathlib.Path(f'out/{DOC}_case_board.html').write_text(page, encoding='utf-8')
with open(f'out/{DOC}_tag_table.csv', 'w', newline='', encoding='utf-8-sig') as f:
    w = csv.DictWriter(f, fieldnames=['address','level','axis','label','mode','classifier']); w.writeheader(); w.writerows(rows)
print('cases', sum(tally.values()), dict(tally)); print('sentence functions', dict(fn_count)); print('rows', len(rows))
