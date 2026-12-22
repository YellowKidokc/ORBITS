"""ORBITS + Axioms unified workbook (no AI). Reads sources read-only; writes one .xlsx for upload.
python build_unified_workbook.py <orbits_atoms.jsonl> <Master_Axiom.xlsx> <axiom_catalog.csv> <gpt_nodes.csv> <out.xlsx>"""
import sys, json, csv, re, collections, datetime
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter

ATOMS, MASTER, CATALOG, NODES, OUT = sys.argv[1:6]
csv.field_size_limit(10**8)
atoms = [json.loads(l) for l in open(ATOMS, encoding='utf-8')]
SPIRIT = re.compile(r"\b(grace|sin|sins|god|repent\w*|confess\w*|spirit\w*|faith|salvation|church|holy|soul|divine|christ\w*|lie|lies|truth|forgiv\w*|guilt|moral\w*|righteous\w*|resurrection|prayer|scripture|covenant\w*|revelation|tradition|declared character|historical actuality)\b", re.I)
def layer(a):
    if a['nodeType'] in ('system', 'lens'): return 'CORE (physics-neutral)'
    txt = a['name'] + ' ' + a.get('statementPlain', '') + ' ' + a.get('statementTechnical', '')
    if a['nodeType'] in ('story_state', 'gate', 'rule', 'truth_kind'):
        return 'APPLICATION (moral/spiritual)' if SPIRIT.search(txt) else 'STORY GRAMMAR (neutral)'
    return 'APPLICATION (moral/spiritual)' if SPIRIT.search(txt) else 'CORE (physics-neutral)'
for a in atoms: a['layer'] = layer(a)
by_type = collections.defaultdict(list)
for a in atoms: by_type[a['nodeType']].append(a)

# --- axioms ---
wb = openpyxl.load_workbook(MASTER, read_only=True, data_only=True)
mrows = list(wb['Master Axiom'].iter_rows(values_only=True)); mh = mrows[0]
master = [dict(zip(mh, r)) for r in mrows[1:] if r and r[0]]
loss = {str(r[1]).strip(): r for r in list(wb['LOSSLESS_188_MASTER'].iter_rows(values_only=True))[1:] if r and r[1]}
cat = {r['Axiom_ID'].strip(): r for r in csv.DictReader(open(CATALOG, encoding='utf-8-sig'))}
gpt = {}
for r in csv.DictReader(open(NODES, encoding='utf-8-sig')):
    gpt[(r.get('id') or '').strip()] = r

def s(v): return '' if v is None else str(v).strip()
axioms, edges = [], []
for m in master:
    ax, old = s(m['axiom_id']), s(m['old_id'])
    L, C, G = loss.get(old), cat.get(old, {}), gpt.get(old) or gpt.get(ax) or {}
    eq = s(L[4]) if L and s(L[4]) not in ('', 'None') else s(m.get('formal_expression'))
    axioms.append({
        'axiom_id': ax, 'old_id': old, 'title': s(m['title']), 'claim': s(m['claim']), 'tier': s(m['tier']),
        'domain': s(m['domain']), 'tree_level': s(m['tree_level']), 'depends_on': s(m['depends_on']), 'enables': s(m['enables']),
        'equation': eq, 'has_math': 'yes' if eq and eq not in ('—', '-') else 'no',
        'defeat_conditions': s(m['defeat_conditions']), 'status_master': s(m['status']),
        'lean_mode': s(C.get('Mode')), 'classification': s(C.get('Classification')), 'catalog_status': s(C.get('Status')),
        'gpt_trial_status': s(G.get('status')), 'gpt_trial_result': s(G.get('trial'))[:300], 'gpt_downstream': s(G.get('downstream')),
        'gpt_via_BC6': s(G.get('via_BC6')), 'source_verified': s(G.get('source_verified')),
        'sealed': '', 'receipt': '', 'david_ruling': '', 'honest_blank': s(m.get('honest_blank')),
    })
    for d in re.findall(r'AX-\d{3}', s(m['depends_on'])):
        edges.append({'from': d, 'to': ax, 'type': 'enables', 'source': 'Master Axiom.depends_on'})

# --- axiom -> ORBITS sense proposals (search patterns from the atoms; mode C, proposals) ---
links = []
for a in axioms:
    text = a['title'] + ' ' + a['claim']
    for sn in [x for x in by_type['lens_sense'] if x['layer'].startswith('CORE')]:
        pat = sn.get('search_pattern')
        if not pat: continue
        try:
            m = re.search(pat, text)
        except re.error:
            continue
        if m:
            lens = sn['edges'][0]['target'].split('/')[-1] if sn['edges'] else ''
            links.append({'axiom_id': a['axiom_id'], 'axiom_title': a['title'], 'orbits_sense': sn['nodeID'], 'sense_name': sn['name'],
                          'lens': lens, 'matched_text': m.group(0), 'mode': 'C (pattern match): proposal, review before use'})

# --- findings (known open issues, for the Observatory feed) ---
findings = [
    ('F01', 'Grace matrix convention', 'E9.1 Ĝ=[[1,0],[1,0]] sends −1 to 0 with column vectors; works with row vectors. State the convention; reconcile with [[0,0],[1,1]].', 'Operator Observatory', 'INV-009'),
    ('F02', 'Disconnected nodes', 'AX-172 to AX-186 rest on nothing and nothing rests on them.', 'Operator Observatory', 'INV-008'),
    ('F03', 'The model forgets the knock', 'Awakened + no cancel exactly; the state loses the history. Needs a history dimension.', 'Operator Observatory', 'INV-009'),
    ('F04', 'BC1 names two things', 'AX-058 "Terminal Observer Exists" vs "no handle on the inside". Separate IDs.', 'Operator Observatory', 'INV-008'),
    ('F05', 'Perfect coherence not holdable', 'dC/dt = O·G(1−C) − S·C gives −S at C=1. Continuing grace, not frozen equilibrium?', 'Operator Observatory', 'INV-004'),
    ('F06', 'BC6 unsupported foundation', '59 downstream; ground it in the uniqueness-of-the-actual-infinite axiom.', 'GPT 197-node trial', 'INV-008'),
    ('F07', 'Sign invariance fails for unrestricted unitaries', 'Node 75: state σ as a postulate; add edges 75→76/77/78.', 'GPT 197-node trial + Claude audit', 'INV-005'),
    ('F08', 'Law 6 capacity error', 'At D = T, C = B·log₂2 = B, not failure.', 'Claude audit', 'INV-005'),
    ('F09', 'Law 7 privileged frame / Law 8 outcome choice', 'Map righteousness to the invariant; faith chooses the basis, not the outcome.', 'Claude audit', 'INV-005'),
    ('F10', 'Law 4 has no finite minimum', 'dV/dr = α/r² + k > 0; bound states need the quantum kinetic term.', 'GPT', 'INV-005'),
]

# --- write ---
out = openpyxl.Workbook(); out.remove(out.active)
HF, HB = Font(bold=True, color='FFFFFF'), PatternFill('solid', fgColor='4A3410')
def sheet(name, rows, note, cols=None):
    ws = out.create_sheet(name); ws.append([note]); ws['A1'].font = Font(italic=True, color='666666')
    if not rows: ws.append(['(empty)']); return
    cols = cols or list(rows[0]); ws.append(cols)
    for c in ws[2]: c.font, c.fill = HF, HB
    for r in rows: ws.append([r.get(k, '') if isinstance(r, dict) else r[i] for i, k in enumerate(cols)])
    for i, c in enumerate(cols, 1):
        w = max([len(str(c))] + [min(60, len(str(r.get(c, '') if isinstance(r, dict) else r[i-1]))) for r in rows[:300]]) + 2
        ws.column_dimensions[get_column_letter(i)].width = min(60, max(10, w))
    ws.freeze_panes = 'A3'; ws.auto_filter.ref = f'A2:{get_column_letter(len(cols))}{len(rows) + 2}'
def atom_rows(t, extra=()):
    return [{'id': a['nodeID'], 'layer': a['layer'], 'name': a['name'], 'plain': a.get('statementPlain', ''), 'technical': a.get('statementTechnical', ''),
             'links': '; '.join(f"{e['type']}→{e['target'].split('/')[-1]}" for e in a['edges']),
             **{k: (json.dumps(a.get(k), ensure_ascii=False) if isinstance(a.get(k), (dict, list)) else a.get(k, '')) for k in extra},
             'source': a['provenance']['sourcePath'], 'mode': a['provenance']['mode']} for a in by_type[t]]
today = datetime.date.today().isoformat()
readme = [{'sheet': k, 'what': v} for k, v in [
    ('Axioms', f'{len(axioms)} axioms (Master_Axiom "Master Axiom" sheet) joined with LOSSLESS_188 equations, the 192 catalog (Lean mode), and GPT\'s 197-node trial. Columns sealed / receipt / david_ruling are blank for the Observatory to fill from real work only.'),
    ('Axiom_Dependencies', f'{len(edges)} edges from depends_on.'),
    ('ORBITS_Lenses / Senses / States / Gates / Rules / Truth_Kinds / Catalog', f'{len(atoms)} ORBITS atoms (extracted, mode E) from Kimi\'s sources.'),
    ('Axiom_ORBITS_Links', f'{len(links)} proposed axiom→sense links by the senses\' own search patterns. Proposals only.'),
    ('Findings', 'Open issues from the Observatory, GPT\'s 197-node trial and the Master Equation audit, each tied to an investigation file.'),
    ('Rule', 'Nothing here is canon. Seals and receipts record work done in a model.'),
    ('Built', f'{today} by build_unified_workbook.py (no AI)')]]
sheet('README', readme, 'ORBITS + Axioms unified workbook')
sheet('Axioms', axioms, 'Axiom chain, one row per axiom')
sheet('Axiom_Dependencies', edges, 'from → to (from depends_on)')
sheet('ORBITS_Lenses', atom_rows('lens', ('template_fields',)), 'The six lenses')
sheet('ORBITS_Senses', atom_rows('lens_sense', ('tier', 'search_pattern', 'catalog_rows')), 'Lens senses')
sheet('ORBITS_States', atom_rows('story_state', ('height',)), 'Twelve story states; links = allowed next states')
sheet('ORBITS_Gates', atom_rows('gate'), 'Four gates')
sheet('ORBITS_Rules', atom_rows('rule'), 'Rules (R5, R7 absent in source)')
sheet('Truth_Kinds', atom_rows('truth_kind', ('associated_with', 'where')), 'Kinds of truth and the lens each checks')
cat_rows = atom_rows('catalog_term', ('primary', 'secondary', 'origin_file', 'origin_line'))
sheet('ORBITS_Catalog_CORE', [r for r in cat_rows if r['layer'].startswith('CORE')], 'Catalog terms with no spiritual content: the physics-neutral ORBITS')
sheet('ORBITS_Catalog_APPLIED', [r for r in cat_rows if not r['layer'].startswith('CORE')], 'Catalog terms that apply ORBITS to moral/spiritual cases')
lay = collections.Counter((a['nodeType'], a['layer']) for a in atoms)
sheet('Layer_Summary', [{'type': t, 'layer': l, 'count': n} for (t, l), n in sorted(lay.items())], 'CORE = physics-neutral ORBITS; APPLICATION = moral/spiritual uses (kept separate)')
sheet('Axiom_ORBITS_Links', links, 'Proposed: axiom text matched by a sense pattern')
sheet('Findings', [dict(zip(('id', 'title', 'detail', 'found_by', 'investigation'), f)) for f in findings], 'Open findings')
out.save(OUT)
print(f'axioms {len(axioms)} · dependency edges {len(edges)} · atoms {len(atoms)} · axiom→ORBITS links {len(links)} · findings {len(findings)}')
print('axioms with GPT trial data:', sum(1 for a in axioms if a['gpt_trial_status']), '· with equations:', sum(1 for a in axioms if a['has_math'] == 'yes'))
