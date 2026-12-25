from standards import tests
"""Offline analysis and corpus adapter. Runtime uses Python 3.10+ stdlib."""
import json,re,sys,zipfile,io,urllib.request,urllib.parse,hashlib,itertools,copy
import xml.etree.ElementTree as ET
from pathlib import Path
from collections import Counter,defaultdict
ROOT=Path(__file__).resolve().parent
DATA_ROOT=ROOT if (ROOT/'registry.json').exists() else ROOT/'starter'
REG=json.loads((DATA_ROOT/'registry.json').read_text(encoding='utf8'))
INDEX=defaultdict(list)
for i,r in enumerate(REG['registry']):
 if r['kind']=='literal':INDEX[r['term'].casefold()].append(i)
patterns=[(t,re.compile(r'(?<!\w)'+r'\s+'.join(map(re.escape,t.split()))+r'(?!\w)',re.I)) for t in INDEX if t]
def scan(text):
 hits=[dict(start=m.start(),end=m.end(),text=m[0],term=t,entries=INDEX[t]) for t,p in patterns for m in p.finditer(text)]
 return sorted(hits,key=lambda x:(x['start'],-x['end']))
REV='6707c133de713130cabe647f2f218681d65fdc15'
URL='https://api.github.com/repos/peldszus/arg-microtexts/zipball/'+REV
CREDIT='Andreas Peldszus & Manfred Stede (2015), An annotated corpus of argumentative microtexts. English translation. XML reorganized and analyzed by ORBITS. Corpus and adapted corpus data licensed CC BY-NC-SA 4.0. https://creativecommons.org/licenses/by-nc-sa/4.0/'
def get(url):
 with urllib.request.urlopen(url,timeout=30) as response:
  raw=response.read(12000001)
  if len(raw)>12000000:raise ValueError('response too large')
  return raw
def corpus(raw):
 with zipfile.ZipFile(io.BytesIO(raw)) as z:
  for f in sorted(z.namelist()):
   if f.endswith('/LICENSE'):(ROOT/'Corpus-LICENSE.txt').write_bytes(z.read(f))
   if '/corpus/en/' not in f or not f.endswith('.xml'):continue
   b=z.read(f); x=ET.fromstring(b)
   yield dict(id=x.get('id'),source='https://github.com/peldszus/arg-microtexts/blob/'+REV+'/'+f.split('/',1)[1],sha256=hashlib.sha256(b).hexdigest(),topic=x.get('topic_id'),stance=x.get('stance'),units={u.get('id'):u.text for u in x.findall('edu')},roles={u.get('id'):u.get('type') for u in x.findall('adu')},edges=[u.attrib for u in x.findall('edge')])
def shape(roles,edges):
 # Reify inference edges so an undercut can attack an inference itself.
 children=defaultdict(list); labels=dict(roles);out=set()
 for e in edges:
  if e['type']=='seg':continue
  i,a,b=e['id'],e['src'],e['trg']
  if i in labels or a in out or a not in roles:raise ValueError('unsupported graph')
  labels[i]=e['type'];children[b].append(i);children[i].append(a);out.update([a,i])
 root,=set(labels)-out
 seen=set()
 def visit(i):
  if i in seen:raise ValueError('cycle')
  seen.add(i)
  branches=sorted(visit(k) for k in children[i])
  return labels[i]+('('+','.join(branches)+')' if branches else '')
 code=visit(root)
 if seen!=set(labels):raise ValueError('disconnected')
 return code
def evaluate(a):
 roles=a['roles']; edges=a['edges']
 code=shape(roles,edges)
 keys=list(roles)+[e['id'] for e in edges]
 mapping={v:'x'+str(i) for i,v in enumerate(reversed(keys))}
 renamed=[{k:mapping.get(v,v) if k!='type' else v for k,v in e.items()} for e in reversed(edges)]
 change=copy.deepcopy(edges)
 first=next(e for e in change if e['type']!='seg')
 old=first['type'];first['type']='reb' if old=='sup' else 'sup'
 a.update(signature=code,renaming_preserves=shape({mapping[k]:v for k,v in roles.items()},renamed)==code,
          edit=[first['id'],old,first['type']],edit_changes=shape(roles,change)!=code,
          hits={k:scan(v) for k,v in a['units'].items()})
def logic():
 # Two-valued propositional logic, every valuation of p and q
 P,Q='P','Q'
 def neg(x):return ('¬',x)
 def imp(x,y):return ('→',x,y)
 def val(x,p,q):
  if isinstance(x,str):return p if x=='P' else q
  v=val(x[1],p,q)
  if x[0]=='¬':return not v
  w=val(x[2],p,q)
  return {'→':not v or w,'∧':v and w,'∨':v or w}[x[0]]
 def fmt(x):
  if isinstance(x,str):return x
  return '¬'+fmt(x[1]) if x[0]=='¬' else '('+fmt(x[1])+x[0]+fmt(x[2])+')'
 for name,x,y in [('Contraposition',imp(P,Q),imp(neg(Q),neg(P))),('Implication',imp(P,Q),('∨',neg(P),Q)),('De Morgan',neg(('∧',P,Q)),('∨',neg(P),neg(Q))),('Conjunction order',('∧',P,Q),('∧',Q,P)),('Double negation',neg(neg(P)),P),('Necessary vs sufficient',imp(P,Q),imp(Q,P)),('And vs inclusive or',('∧',P,Q),('∨',P,Q)),('Negation scope',neg(('∧',P,Q)),('∧',neg(P),Q))]:
  table=[dict(P=p,Q=q,left=val(x,p,q),right=val(y,p,q)) for p,q in itertools.product([False,True],repeat=2)]
  yield dict(name=name,left=fmt(x),right=fmt(y),equivalent=all(t['left']==t['right'] for t in table),table=table)
def analyze(docs):
 grouped=defaultdict(list);counts=Counter();freq=Counter()
 for a in docs:
  evaluate(a);grouped[a['signature']].append(a)
  terms=[h['term'] for hits in a['hits'].values() for h in hits];counts.update(terms);freq.update(set(terms))
 groups=[]
 for s,items in sorted(grouped.items(),key=lambda pair:(-len(pair[1]),pair[0])):
  gid='G'+hashlib.sha256(s.encode()).hexdigest()[:8]
  for a in items:a['group']=gid
  groups.append(dict(id=gid,count=len(items),signature=s,topics=sorted(set(a['topic'] for a in items if a['topic'])),members=[a['id'] for a in items]))
 return dict(standards=list(tests()),credit=CREDIT,api=URL,documents=docs,groups=groups,logic=list(logic()),terms=[dict(term=t,matches=counts[t],documents=freq[t],entries=INDEX[t]) for t in sorted(INDEX,key=lambda t:(-freq[t],t))],stats=dict(documents=len(docs),topics=len({a['topic'] for a in docs if a['topic']}),stances=dict(Counter(a['stance'] or 'unlabeled' for a in docs)),relations=dict(Counter(e['type'] for a in docs for e in a['edges'] if e['type']!='seg')),patterns=len(groups),repeated=sum(g['count']>1 for g in groups),cross_topic=sum(len(g['topics'])>1 for g in groups),renamed=sum(a['renaming_preserves'] for a in docs),changed=sum(a['edit_changes'] for a in docs),literal_terms=len(INDEX),matched_terms=len(freq),spans=sum(counts.values())))
if __name__=='__main__':
 data=analyze(list(corpus(get(URL) if len(sys.argv)==1 else Path(sys.argv[1]).read_bytes())))
 print(data['stats'],data['groups'][0])
 (DATA_ROOT/'corpus.json').write_text(json.dumps(data,ensure_ascii=False),encoding='utf8')
