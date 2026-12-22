"""Step 2 (DeepSeek): per section, one mode per pass. Output marked by mode:
classify = C (closed registry) · cases/links = G (proposed) · grades = C (closed lists). Resumable."""
import sys, os, json, pathlib, time, urllib.request
DOC = sys.argv[1]
A = json.loads(pathlib.Path(f'out/{DOC}_anchors.json').read_text(encoding='utf-8'))
DOMAIN = ['God','Logic','Mathematics','Physics','Human life']; QUESTION = ['Existence','Distinction','Relation','Orientation']
FUNCTION = ['Define','Assert','Support','Test']; EVAL = ['Correspondence','Coherence','Fruit','Covenantal fidelity']
CONNECT = ['Supports','Challenges','Depends on','Corresponds to']
SOURCE_TYPES = ['Academic','Firsthand/named','Documentary testimony','Christian journalism','Ministry/secondhand','Critical/context','Discovery only','Primary historical text','Scripture','Formal/mathematical','Author argument (no outside source)']
def ask(system, user, tag):
    body = json.dumps({'model':'deepseek-chat','temperature':0,'max_tokens':8000,'response_format':{'type':'json_object'},
        'messages':[{'role':'system','content':system},{'role':'user','content':user}]}).encode()
    req = urllib.request.Request('https://api.deepseek.com/chat/completions', body,
        {'Content-Type':'application/json','Authorization':'Bearer '+os.environ['DEEPSEEK_API_KEY']})
    for a in range(5):
        try:
            r = json.load(urllib.request.urlopen(req, timeout=600))
            out = json.loads(r['choices'][0]['message']['content'])
            print(f"  {tag}: {r['usage']['prompt_tokens']}+{r['usage']['completion_tokens']}", flush=True); return out
        except Exception as e: print('  retry', tag, a, str(e)[:80], flush=True); time.sleep(15)
    raise RuntimeError(f"{tag} failed. No incomplete section was marked done.")
CLASSIFY = f"""Classify each sentence using ONLY these full-name labels (never invent):
domain 1-3 {DOMAIN}; question 1-2 {QUESTION}; function exactly 1 {FUNCTION}
 (Define = terms/scope · Assert = claims, hypotheses, conclusions · Support = evidence, data, sources, proofs, stories offered as evidence · Test = objections, counterexamples, limits, concessions, kill conditions)
evaluation_applies 0-2 of {EVAL} (which checks WOULD apply; NEVER whether it passes)
key_words: up to 3 meaning-carrying words, each with its domain (word only; no names/numbers unless the point).
JSON {{"rows":[{{"id":..,"domain":[..],"question":[..],"function":"..","evaluation_applies":[..],"key_words":[{{"w":"..","domain":".."}}]}}]}}"""
CASES = f"""Build the CASES in this section. A Case = one central claim + what bears on it.
Each Case: id (C01..), claim (<=15 words, faithful), claim_sentences [ids],
 Separate an admitted foundation from findings. Distinguish the source's statement from the conclusion.
 Split compound claims at changes in scope or order (God, Formal, Empirical, Historical, Personal).
 Include bridge (premise needed to cross from finding to conclusion), rival (strongest alternative),
 discriminator (observation that would separate them). Use null where absent.
 Direct means the source bears on this exact proposition. A source reporting someone's view supports attribution.
 A caveat belongs under tests. A shared premise is not another independent witness.
 support: [{{"role":"Direct|Attribution|Premise|Limit|Analogy|Unknown","label":"<=8 words","sentences":[ids],"kind":"evidence|testimony|story|scripture|argument|proof"}}],
 tests: [{{"label":"<=8 words","sentences":[ids],"kind":"objection|counterexample|limit|concession|kill-condition","effect":"weakens|limits|refutes"}}].
Connections between Cases: [{{"from":..,"to":..,"type": one of {CONNECT},"why":"<=10 words"}}].
DIRECTION RULES: Supports = FROM makes TO stronger (evidence -> claim, never claim -> evidence). Challenges = FROM makes TO weaker (objection -> claim it attacks). Depends on = FROM needs TO.
An untested hypothesis may only 'Depends on' or 'Corresponds to'; it never 'Supports' another case.
Every objection/kill condition must be a test on the Case it targets. Only sentence ids given. Add nothing not in the text.
JSON {{"cases":[...],"connections":[...]}}"""
GRADE = f"""Grade each SUPPORT item. source_type from {SOURCE_TYPES}. Grade the WITNESS/SOURCE, not the event.
cost, outsider, durable, checkable: each yes|partial|no|unknown (cost = did the witness pay to say it; outsider = no reason to flatter Christianity; durable = holds across years/places/studies; checkable = names, dates, a primary source one can look up).
independence_key: short name of the underlying original source, so echoes group together.
JSON {{"grades":[{{"case":"C..","support_index":int,"source_type":"..","cost":"..","outsider":"..","durable":"..","checkable":"..","independence_key":".."}}]}}"""
outp = pathlib.Path(f'out/{DOC}_deepseek.json')
R = json.loads(outp.read_text(encoding='utf-8')) if outp.exists() else {}
secs = sorted({s['section'] for s in A['spans'] if s['section']})
for sec in secs:
    if sec in R and R[sec].get('done'):
        if R[sec].get('source_sha256') != A['reference_points']['sha256']:
            raise ValueError("Cached section has a different or unknown source. Use a new document ID.")
        continue
    sp = [s for s in A['spans'] if s['section'] == sec]; print('==', sec, len(sp), 'spans', flush=True)
    rows = []
    for i in range(0, len(sp), 45):
        rows += ask(CLASSIFY, '\n'.join(f"{s['id']} | {s['text']}" for s in sp[i:i+45]), f'{sec} classify {i}').get('rows', [])
    full = '\n'.join(f"{s['id']} | {s['text']}" for s in sp)
    cs = ask(CASES, full, f'{sec} cases')
    txt = {s['id']: s['text'] for s in sp}
    sup = '\n'.join(f"{c['id']} #{k}: {x.get('label','')} | " + ' '.join(txt.get(i, '') for i in x.get('sentences', []))
                    for c in cs.get('cases', []) for k, x in enumerate(c.get('support', [])))
    gr = ask(GRADE, sup, f'{sec} grade') if sup else {}
    R[sec] = {'source_sha256': A['reference_points']['sha256'], 'rows': rows, 'cases': cs.get('cases', []), 'connections': cs.get('connections', []), 'grades': gr.get('grades', []),
              'modes': {'rows': 'C', 'cases': 'G-proposed', 'connections': 'G-proposed', 'grades': 'C'}, 'done': True}
    outp.write_text(json.dumps(R, ensure_ascii=False, indent=1), encoding='utf-8')
print('DONE', len(R), 'sections')
