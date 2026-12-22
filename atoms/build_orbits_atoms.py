"""ORBITS -> atoms. Reads Kimi's ORBITS source files read-only and writes one envelope-conformant atom per element.
No AI. Every atom is mode E (extracted) with provenance (path + sha256). Usage: python build_orbits_atoms.py <ORBITS folder> [<workbench index.html>]"""
import sys, os, json, re, hashlib, html as H
SRC = sys.argv[1]; WB = sys.argv[2] if len(sys.argv) > 2 else None
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out'); os.makedirs(OUT, exist_ok=True)
def sha(p): return hashlib.sha256(open(p, 'rb').read()).hexdigest()
def rel(p): return os.path.relpath(p, SRC).replace('\\', '/')
atoms = {}
def atom(aid, typ, name, plain='', technical='', src=None, edges=None, extra=None):
    a = {'@id': f'tp:orbits/{aid}', 'nodeID': aid, 'nodeType': typ, 'name': name, 'status': 'extracted (E) · REVIEW_REQUIRED',
         'version': '2026-12-22.1', 'statementPlain': plain, 'statementTechnical': technical,
         'provenance': {'sourcePath': rel(src) if src else 'n/a', 'sha256': sha(src) if src else '0' * 64, 'mode': 'E', 'builder': 'build_orbits_atoms.py'},
         'edges': edges or []}
    if extra: a.update(extra)
    atoms[aid] = a; return a
ROOT = atom('ORBITS', 'system', 'ORBITS', 'Six questions for any act: Operator, Readout, Boundary, Invariant, Transition, State. A story is a chain of these.')
# 1. Lenses + their sense choices + catalog records
ref = os.path.join(SRC, 'reference')
for L in 'ORBITS':
    p = next((os.path.join(ref, f) for f in os.listdir(ref) if f.startswith(f'ORBITS_{L}_')), None)
    if not p: continue
    d = json.load(open(p, encoding='utf-8')); lid = f'LENS.{L}'
    atom(lid, 'lens', f"{L} · {d.get('coverage', {}).get('section', L)}", d.get('question', ''), ' / '.join(d.get('always_check', [])), p,
         [{'type': 'part_of', 'target': 'tp:orbits/ORBITS'}], {'template_fields': list((d.get('template') or {}).keys()), 'coverage': d.get('coverage')})
    ROOT['edges'].append({'type': 'has_lens', 'target': f'tp:orbits/{lid}'})
    for tier, items in (('first choice', d.get('use_first', [])), ('additional', d.get('additional_choices', []))):
        for c in items:
            sid = f"SENSE.{L}.{c.get('topic') or c['id'].split('/')[-1]}"
            atom(sid, 'lens_sense', c.get('name', sid), c.get('ask', ''), c.get('example', ''), p,
                 [{'type': 'sense_of', 'target': f'tp:orbits/{lid}'}], {'tier': tier, 'search_pattern': c.get('search_pattern'), 'catalog_rows': c.get('catalog_rows')})
    for key, r in (d.get('records') or {}).items():
        topics = (d.get('index', {}).get(key) or {}).get('topics', [])
        atom(f'CAT.{L}.{key}', 'catalog_term', r.get('name', key), r.get('why', ''), r.get('source', ''), p,
             [{'type': 'catalog_of', 'target': f'tp:orbits/{lid}'}] + [{'type': 'indexed_under', 'target': f'tp:orbits/SENSE.{L}.{t}'} for t in topics],
             {'primary': r.get('primary'), 'secondary': r.get('secondary'), 'origin_file': r.get('file'), 'origin_line': r.get('line')})
# 2. Grammar: states, gates, rules
gp = os.path.join(SRC, 'orbits_engine', 'grammar.json'); g = json.load(open(gp, encoding='utf-8'))
for k, s in g['states'].items():
    atom(f'STATE.{k}', 'story_state', s.get('label', k), f"Height: {s.get('height')}", '', gp,
         [{'type': 'part_of', 'target': 'tp:orbits/ORBITS'}] + [{'type': 'may_be_followed_by', 'target': f'tp:orbits/STATE.{n}'} for n in s.get('next', [])],
         {'height': s.get('height'), 'flags': {f: s[f] for f in s if f not in ('label', 'height', 'next')}})
for k, v in g['gate_kinds'].items():
    atom(f'GATE.{k}', 'gate', k.replace('_', ' '), f"A choice between: {' / '.join(v)}", '', gp,
         [{'type': 'part_of', 'target': 'tp:orbits/ORBITS'}] + [{'type': 'leads_to', 'target': f'tp:orbits/STATE.{n}'} for n in v])
for k, v in g['rules'].items():
    atom(f'RULE.{k}', 'rule', k, v if isinstance(v, str) else json.dumps(v, ensure_ascii=False), '', gp, [{'type': 'governs', 'target': 'tp:orbits/ORBITS'}])
# 3. Kinds of truth (from the workbench page, if given)
if WB and os.path.exists(WB):
    t = open(WB, encoding='utf-8').read(); m = re.search(r'"truthKinds":(\[.*?\])', t)
    for k in (json.loads(m.group(1)) if m else []):
        name = k['Kind of truth']; lens = k.get('ORBITS lens it checks', '')
        atom(f"TRUTH.{re.sub(r'[^A-Za-z]+', '_', name).strip('_').upper()}", 'truth_kind', name, k.get('A thing is true when…', ''), k.get('What checking it requires', ''), WB,
             [{'type': 'checks_lens', 'target': f'tp:orbits/LENS.{x}'} for x in re.findall(r'\b([ORBITS])\b', lens.split('—')[0])],
             {'associated_with': k.get('Associated with'), 'where': k.get('Where that lives here')})
# write
with open(os.path.join(OUT, 'orbits_atoms.jsonl'), 'w', encoding='utf-8') as f:
    for a in atoms.values(): f.write(json.dumps(a, ensure_ascii=False) + '\n')
import collections
cnt = collections.Counter(a['nodeType'] for a in atoms.values())
missing = sum(1 for a in atoms.values() for e in a['edges'] if e['target'].split('tp:orbits/')[-1] not in atoms)
idx = ['# ORBITS as atoms', '', f'Built by `build_orbits_atoms.py` from Kimi\'s ORBITS sources (read-only). Every atom is **extracted (E)**, status REVIEW_REQUIRED, with source path + sha256.', '',
       '| Atom type | Count |', '|---|---|'] + [f'| {k} | {v} |' for k, v in cnt.most_common()] + ['', f'Edges pointing to atoms not (yet) present: {missing} (e.g. catalog topics without a sense atom; review list).', '',
       '## Open for the crew', '- The 12 *operations* and any lens senses not in the reference JSON are not yet extracted: add their source and rerun.',
       '- Rules R5/R7 are absent from grammar.json (only R1–R4, R6, R8–R10 exist). Confirm whether they were retired or never written.',
       '- Every atom is E (what the sources say). Promoting any to canon is David\'s call.']
open(os.path.join(OUT, 'INDEX.md'), 'w', encoding='utf-8').write('\n'.join(idx) + '\n')
print(dict(cnt), '| total', len(atoms), '| dangling edges', missing)
