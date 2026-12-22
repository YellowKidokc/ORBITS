"""Definitions (math vs plain) + axioms (with equations) + links + a Z3/Lean test queue -> one Excel workbook. No AI.
Sources are only read, never changed."""
import re, csv, glob, os, openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter
DOSS = r'\\192.168.2.50\h_hp\Obsidian\Definitions\Spiritual Terms Dossiers 2026-12-21 (DeepSeek draft)'
MASTER = r'C:\Users\David\Documents\faiththruphysics.com\Master_Axiom.xlsx'
CATALOG = r'D:\GitHub\Adams Claim Builder\03_AXIOMS_192_FULL_CLASSIFICATION_CATALOG.csv'
LEDGER = r'D:\GitHub\Adams Claim Builder\04_LEAN4_FORMAL_VERIFICATION_LEDGER.csv'
FORMULA = re.compile(r"(\$[^$\n]{2,}\$|[∫∂Σ∏∇≈≤≥⊗⟨⟩]|[A-Za-zΑ-ω_ʹ'()]\s*(=|→|×)\s*[A-Za-zΑ-ω0-9_(∅∞-])")
MATHWORD = re.compile(r"\b(equation|operator|function|variable|lagrangian|entropy|integral|derivative|probability|vector|matrix|tensor|eigen\w*|theorem|lemma|lean|z3|formal(?:ly|ized)?|axiom)\b", re.I)
def front(t):
    m = re.match(r'^---\n(.*?)\n---\n(.*)$', t, re.S)
    if not m: return {}, t
    fm = {}
    for l in m.group(1).split('\n'):
        k, _, v = l.partition(':')
        if _: fm[k.strip()] = v.strip().strip('"')
    return fm, m.group(2)
defs = []
for p in sorted(glob.glob(os.path.join(DOSS, '*.md'))):
    if os.path.basename(p).startswith('_'): continue
    t = open(p, encoding='utf-8').read(); fm, body = front(t)
    body = re.sub(r'##[^\n]*χ Variables.*?(?=\n## |\Z)', '', body, flags=re.S)       # χ legend = classification, not math
    body = '\n'.join(l for l in body.split('\n') if 'AI draft (deepseek' not in l)   # template footer
    text = fm.get('short_line', '') + '\n' + body
    def is_math(l):
        if re.search(r'[∧∨¬∀∃⊢⊨≤≥∫∂∇⊗⟨⟩]|\$[^$]{2,}\$', l): return True                      # logic / calculus symbols
        if re.search(r'\b[A-Za-z]\w{0,6}\s*\(\s*\w+(\s*,\s*\w+)*\s*\)\s*(→|=|∧)', l): return True  # predicate form: P(x) → …
        if re.search(r'\b[A-Z]\w{0,3}\s*=\s*[A-Z0-9|(]', l) and not re.search(r'=\s*(the|a|an|regard|not)\b', l): return True  # C = B log2(…)
        if re.search(r'[A-Za-z]\s*×\s*[A-Za-z].*→', l): return True                              # Agent × Message → Outcome
        return False
    formula_lines = [l.strip() for l in text.split('\n') if is_math(l) and len(l.strip()) < 240][:3]
    hits = formula_lines
    words = sorted({m.group(0).lower() for m in MATHWORD.finditer(text)} - {'axiom', 'formal', 'formally', 'formalized', 'theorem', 'lean'})
    if not words and re.search(r'\*\*Formal reading\*\*', text): words = ['formal reading (prose only)']
    eq = any(re.search(r'[∫∂∇]|log|\|[+\-]?⟩|\b[A-Z]\w{0,3}\s*=\s*[A-Z0-9|(-]', l) for l in formula_lines)
    kind = ('MATH (has a formula): EQUATION (quantitative)' if eq else 'MATH (has a formula): LOGIC (predicate formula)') if hits else ('MATH-ADJACENT (math words, no formula)' if words else 'PLAIN')
    defs.append(dict(term=fm.get('term', os.path.basename(p)[:-3]), slug=fm.get('slug', ''), kind=kind, short_line=fm.get('short_line', ''),
                     formulas=' | '.join(formula_lines), math_words=', '.join(words), chi=fm.get('chi_variables', ''), status=fm.get('status', ''),
                     confidence=fm.get('confidence', ''), file=os.path.basename(p)))
wb = openpyxl.load_workbook(MASTER, read_only=True, data_only=True)
lossless = {}
for r in list(wb['LOSSLESS_188_MASTER'].iter_rows(values_only=True))[1:]:
    if r[1] and re.match(r'^[A-Z]\d', str(r[1])): lossless[str(r[1]).strip()] = r
master = {}
for r in list(wb['Master Axiom'].iter_rows(values_only=True))[1:]:
    if r[1]: master[str(r[1]).strip()] = r
cat = {r['Axiom_ID'].strip(): r for r in csv.DictReader(open(CATALOG, encoding='utf-8-sig'))}
ledger = list(csv.DictReader(open(LEDGER, encoding='utf-8-sig')))
axioms = []
for aid in sorted(set(lossless) | set(master) | set(cat), key=lambda x: [int(n) if n.isdigit() else n for n in re.split(r'(\d+)', x)]):
    L, M, C = lossless.get(aid), master.get(aid), cat.get(aid, {})
    eq = (str(L[4]) if L and L[4] not in (None, 'None') else '')
    axioms.append(dict(id=aid, title=(M[2] if M else '') or '', statement=(str(L[3]) if L else (M[3] if M else '')) or '', equation=eq,
                       dependencies=(str(L[5]) if L and L[5] else ''), layer=(str(L[6]) if L and L[6] else ''),
                       mode=C.get('Mode', ''), classification=C.get('Classification', ''), cat_status=C.get('Status', ''),
                       kind='MATH (has equation)' if eq.strip() else 'PLAIN'))
# links: a definition is linked to an axiom when its term (or its main word) appears in the axiom title/statement
links = []
for d in defs:
    key = re.sub(r'\s*\(.*?\)', '', d['term']).strip().lower()
    if len(key) < 4: continue
    pat = re.compile(r'\b' + re.escape(key) + r'\b', re.I)
    for a in axioms:
        if pat.search(a['title'] + ' ' + a['statement']):
            links.append(dict(term=d['term'], term_kind=d['kind'], axiom=a['id'], axiom_title=a['title'], axiom_kind=a['kind'],
                              note='term appears in axiom text (string match: a lead, not a confirmed relationship)'))
# test queue: everything with math, plus what a formal test would check
queue = []
for a in axioms:
    if a['kind'].startswith('MATH'):
        led = next((l for l in ledger if a['statement'][:20].lower() in l.get('exact_statement', '').lower()), None)
        queue.append(dict(item=a['id'], type='Axiom', name=a['title'], formula=a['equation'], depends_on=a['dependencies'],
                          suggested_tool='Lean 4 (derivation from dependencies)' if a['dependencies'] not in ('', '∅') else 'Z3 (consistency of the formula with its stated meaning)',
                          lean_status=(led or {}).get('build_result', 'not yet') if led else 'not yet', z3_status='not yet',
                          what_to_check='Does the equation follow from its listed dependencies? Are its symbols defined?'))
for d in defs:
    if d['kind'].startswith('MATH ('):
        queue.append(dict(item=d['slug'] or d['term'], type='Definition', name=d['term'], formula=d['formulas'], depends_on=d['chi'],
                          suggested_tool=('Z3: encode the predicates; check satisfiable, and check against related definitions for contradiction' if 'LOGIC' in d['kind'] else 'Lean 4: define the symbols first, then state the equation'), lean_status='not yet', z3_status='not yet',
                          what_to_check='Is every symbol defined? Does the formula say what the prose says? Does it agree with the axioms it uses?'))
out = openpyxl.Workbook(); out.remove(out.active)
H = Font(bold=True, color='FFFFFF'); F = PatternFill('solid', fgColor='4A3410')
def sheet(name, rows, note):
    ws = out.create_sheet(name); ws.append([note]); ws['A1'].font = Font(italic=True, color='666666')
    if not rows: return
    cols = list(rows[0]); ws.append(cols)
    for c in ws[2]: c.font = H; c.fill = F
    for r in rows: ws.append([r[k] for k in cols])
    for i, c in enumerate(cols, 1): ws.column_dimensions[get_column_letter(i)].width = min(60, max(12, max(len(str(r[c])[:60]) for r in rows[:200]) + 2))
    ws.freeze_panes = 'A3'; ws.auto_filter.ref = f"A2:{get_column_letter(len(cols))}{len(rows)+2}"
import collections
dk = collections.Counter(d['kind'] for d in defs); ak = collections.Counter(a['kind'] for a in axioms)
summary = [dict(what='Definitions (246 spiritual-term dossiers)', count=len(defs), detail='; '.join(f'{k}: {v}' for k, v in dk.items())),
           dict(what='Axioms (Master_Axiom LOSSLESS_188 + Master Axiom + 192 catalog, joined on ID)', count=len(axioms), detail='; '.join(f'{k}: {v}' for k, v in ak.items())),
           dict(what='Definition-axiom links (string match, leads only)', count=len(links), detail=''),
           dict(what='Z3 / Lean test queue', count=len(queue), detail='Axioms with equations + definitions with formulas'),
           dict(what='Existing Lean receipts in ledger', count=len(ledger), detail='; '.join(l.get('declaration_name', '') + '=' + l.get('build_result', '') for l in ledger))]
sheet('Summary', summary, 'Built by build_formal_queue.py (no AI). Sources read-only. Math detection is pattern-based: review the MATH rows by eye.')
sheet('Definitions_MATH', [d for d in defs if d['kind'].startswith('MATH (')], 'Definitions whose text contains a formula')
sheet('Definitions_ADJACENT', [d for d in defs if d['kind'].startswith('MATH-ADJ')], 'Math words but no formula: candidates to formalize or keep as prose')
sheet('Definitions_PLAIN', [d for d in defs if d['kind'] == 'PLAIN'], 'No math')
sheet('Axioms', axioms, 'Joined on axiom ID (A1.1 …). Equation from LOSSLESS_188_MASTER.')
sheet('Def_Axiom_Links', links, 'A term appearing in an axiom is a LEAD, not a confirmed dependency')
sheet('Z3_Lean_Queue', queue, 'Everything with math. Fill lean_status / z3_status only from real runs (receipt or solver output), never by hand-guess.')
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'Definitions_Axioms_Formal_Queue.xlsx'); out.save(path)
for s in summary: print(s['what'], '→', s['count'], '|', s['detail'][:150])
