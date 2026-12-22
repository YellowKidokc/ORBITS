import sys, json, copy; sys.path.insert(0, '.')
src = open('board.py', encoding='utf-8').read(); ns = {}
exec(src[src.index('WEAK_SOURCES'):src.index('for d, v in R.items():\n    g = collections.defaultdict(dict)')], ns)
st = ns['standing']
g = {0: {'source_type': 'Academic', 'checkable': 'yes', 'independence_key': 'x'}}
print('1 proof labelled "No receipt exists"     ->', st({'support': [{'kind': 'proof', 'label': 'No receipt exists'}]}, g)[0])
print('2 "Unverified rumor", graded secondhand  ->', st({'support': [{'kind': 'evidence', 'label': 'Unverified rumor'}]}, {0: {'source_type': 'Ministry/secondhand', 'checkable': 'no'}})[0])
print('3 same evidence with NO grade            ->', st({'support': [{'kind': 'evidence', 'label': 'Julian letter'}]}, {})[0])
print('4 same evidence, graded academic+checkable->', st({'support': [{'kind': 'evidence', 'label': 'Julian letter'}]}, g)[0])
R = json.load(open('raw3.json', encoding='utf-8')); R.pop('_cross')
ch = 0; tot = 0
for d, v in R.items():
    G = {}
    for x in v['grades']: G.setdefault(x['case'].split()[0].strip('#'), {})[x.get('support_index')] = x
    for c in v['cases']:
        tot += 1; ch += st(c, G.get(c['id'], {}))[0] != st(c, {})[0]
print(f'5 remove all grades: {ch} of {tot} standings change')
