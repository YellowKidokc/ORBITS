"""Controlled English renditions and explicit formal encodings, authored together."""
from itertools import product
from checks import cues,relations
import re
def profile(text,method):
 sentences=[s for s in re.split(r'(?<=[.!?])\s+',text.strip()) if s]
 result=[]
 for i in range(13):
  status,q,*_=method.examine(i,sentences)
  result.append([status,method.duty(i,q)])
 return result
def tests():
 phrases={'P':'the lamp is on','Q':'the room is lit','R':'the sensor responds','¬P':'the lamp is off','¬Q':'the room is unlit',
 'P→Q':'if the lamp is on, then the room is lit','Q→P':'if the room is lit, then the lamp is on','Q→R':'if the room is lit, then the sensor responds','P→R':'if the lamp is on, then the sensor responds','P∨Q':'the lamp is on or the room is lit','P∧Q':'the lamp is on and the room is lit'}
 def holds(expr,v):
  if expr[0]=='¬':return not v[expr[1]]
  if len(expr)==1:return v[expr]
  x,op,y=expr
  return {'→':not v[x] or v[y],'∨':v[x] or v[y],'∧':v[x] and v[y]}[op]
 for name,a,b,c,contrast in [
 ('Modus ponens','P→Q','P','Q',('P→Q','Q','P')),
 ('Modus tollens','P→Q','¬Q','¬P',('P→Q','¬P','¬Q')),
 ('Hypothetical syllogism','P→Q','Q→R','P→R',('Q→P','Q→R','P→R')),
 ('Disjunctive syllogism','P∨Q','¬P','Q',('P∨Q','P','Q')),
 ('Conjunction introduction','P','Q','P∧Q',('P','R','P∧Q')),
 ('Disjunction introduction','P','R','P∨Q',('P∨Q','R','P'))]:
  variants=[]
  for kind,(x,y,z) in [('base',(a,b,c)),('reworded',(b,a,c)),('contrast',contrast)]:
   connector='It follows that' if kind=='reworded' else 'Therefore,'
   text=f'{phrases[x].capitalize()}. {phrases[y].capitalize()}. {connector} {phrases[z]}.'
   counter=[]
   for bits in product([False,True],repeat=3):
    v=dict(zip('PQR',bits))
    if holds(x,v) and holds(y,v) and not holds(z,v):counter.append(v)
   profiles={m.__name__.split('.')[-1]:profile(text,m) for m in (cues,relations)}
   if not variants:base=profiles
   changes={k:[i for i,(l,r) in enumerate(zip(base[k],p),1) if l!=r] for k,p in profiles.items()}
   variants.append(dict(kind=kind,formula=f'{x}, {y} ⊢ {z}',text=text,valid=not counter,counterexamples=counter,profiles=profiles,changed=changes))
  yield dict(name=name,variants=variants)
