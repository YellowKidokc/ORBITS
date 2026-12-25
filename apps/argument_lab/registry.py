"""Rebuild the local lexicon. Workbook sheets for agents remain separate."""
import json,sys,hashlib
from pathlib import Path
import openpyxl
categories="""Negation|Which proposition is denied?|not,never,no,neither,without,cannot,nor
Quantifiers|Which members and how many?|all,every,some,none,many,few,most,no,each,exactly one,at least,at most,both
Modality|Possibility, permission, ability or obligation?|may,might,must,can,could,should,would,shall
Exclusivity|What is excluded and where is the focus?|only,solely,exclusively,alone
Conditionality|Which clause is required and in which direction?|if,unless,provided,provided that,only if,if and only if,even if
Temporality|What order or interval is specified?|before,after,until,during,when,since,already,still
Causality|Cause, enablement, prevention or sequence?|causes,enables,prevents,because,since,caused by,leads to
Logical connectives|Which clauses are joined and how?|and,or,nor,either,neither,both
Certainty|Whose degree of confidence?|possibly,probably,certainly,apparently,likely
Exceptions|Which cases fall outside scope?|except,excluding,notwithstanding,except for
Identity|Identity, attribution, comparison or membership?|is,equals,constitutes,resembles,is identical to
Evidence|How strong is the inference?|proves,suggests,implies,supports,indicates,shows
Necessity and sufficiency|Which way does implication run?|necessary,sufficient,required,requires,necessary for,sufficient for
Frequency|Over which opportunities or time period?|always,sometimes,rarely,never,often
Presupposition|What background is taken for granted?|again,still,stopped,stop,continue,know,both,only
Comparison|Relative to which reference?|more,less,equivalent,more than,less than,resembles"""
def make(x,n):
 w=openpyxl.load_workbook(x,read_only=True,data_only=True)
 notes=Path(n).read_text(encoding='utf-8-sig').splitlines()
 registry=[]
 def add(term,category,question,source,kind='literal',meta=None):
  registry.append(dict(term=term.strip(),category=category,question=question,source=source,kind=kind,details=meta))
 for line in categories.splitlines():
  c,q,t=line.split('|')
  for v in t.split(','):add(v,c,q,'User list + ORBITS extensions')
 for i in range(23,37):
  c,t,q,src=notes[i-1].split('\t')[:4]
  for v in ([t] if i>=35 else t.split(', ')):
   if v=='etc.':continue
   broad=i>=35 or v in ['definite possessives','clefts','cardinal and ordinal substitutions']
   for a in ([v] if broad else v.split('/')):
    add(a,c,q,'Research line '+str(i),'construction' if broad else 'prefix' if a.endswith('-') else 'literal',src)
 for v in ['knows','believes','knew','believed','realized','claims','seems']:
  add(v,'Embedding predicate','Does the speaker endorse the embedded statement?','ORBITS extension')
 for sheet in w:
  name=sheet.title
  if name!='SEMANTIC_BUCKETS' and not (name.endswith('_TERMS') and name!='COHERENCE_TERMS'):continue
  rows=iter(sheet.values);hdr=next(rows)
  for i,r in enumerate(rows,2):
   meta=dict(zip(hdr,r))
   add(meta['term'],meta.get('bucket',name),meta.get('recommended_action') or 'Check use and scope in context.',f'{name}!{i}',meta=meta)
 out=dict(registry=registry,agents=[list(row) for row in w['ORBITS_OPERATORS'].values],resources=[dict(zip(notes[42].split('\t'),s.split('\t'))) for s in notes[43:60]],inputs=[dict(file=Path(f).name,sha256=hashlib.sha256(Path(f).read_bytes()).hexdigest()) for f in [x,n]])
 Path('registry.json').write_text(json.dumps(out,ensure_ascii=False,indent=1))
if __name__=='__main__':make(*sys.argv[1:])
