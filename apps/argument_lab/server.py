"""Local REST API. Remote lookup is an explicit CLI operation."""
import json,sys,re,webbrowser,difflib
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import parse_qs,urlsplit,urlencode
from lab import scan,ROOT,REG,get
from lab import DATA_ROOT
DATA=json.loads((DATA_ROOT/'corpus.json').read_text(encoding='utf8'))
def candidates(kind,raw):
 rows=[]
 if kind=='kialo':
  for line in raw.splitlines():
   m=re.match(r'^\s*(\d+(?:\.\d+)*)\.?\s+(?:(Pro|Con):\s*)?(.+)$',line,re.I)
   if m:
    key,side,text=m.groups()
    rows.append(dict(id=key,parent=key.rpartition('.')[0] or None,stance=(side or 'unknown').lower(),text=text))
  ids={r['id'] for r in rows}
  if len(ids)!=len(rows) or any(r['parent'] and r['parent'] not in ids for r in rows):raise ValueError('Missing parent or duplicate id')
 elif kind=='args':
  blob=json.loads(raw)
  for a in blob['arguments']:
   for i,p in enumerate(a['premises']):
    rows.append(dict(id=str(a['id'])+'.'+str(i),parent=a['conclusion'],stance=p.get('stance','unknown'),text=p['text']))
 else:raise ValueError('Use args or kialo')
 if not rows:raise ValueError('No supported argument rows')
 for r in rows:r['hits']=scan(r['text'])
 return dict(format=kind,records=rows,count=len(rows),status='Imported candidates only. Stance is relative to parent. No graph equivalence assumed.')
def compare(a,b):
 # Keep original offsets for insertions as well as replacements
 def tokens(s):return list(re.finditer(r"\w+|[^\w\s]",s))
 def span(s,t,i,j):
  l=t[i].start() if i<len(t) else len(s);r=t[j-1].end() if j>i else l
  return dict(start=l,end=r,text=s[l:r])
 x,y=tokens(a),tokens(b)
 edits=[dict(op=o,before=span(a,x,i,j),after=span(b,y,k,l)) for o,i,j,k,l in difflib.SequenceMatcher(None,[m[0] for m in x],[m[0] for m in y],autojunk=False).get_opcodes() if o!='equal']
 return dict(before=a,after=b,edits=edits,left=scan(a),right=scan(b),identical=a==b,meaning='UNREVIEWED',token_diff_ignores_spacing=True)
class Handler(BaseHTTPRequestHandler):
 def reply(self,value,status=200,html=False):
  data=value if html else json.dumps(value,ensure_ascii=False).encode()
  self.send_response(status);self.send_header('Content-Type',('text/html' if html else 'application/json')+'; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def log_message(self,*args):pass
 def do_GET(self):
  u=urlsplit(self.path);q=parse_qs(u.query).get('q',[''])[0].casefold()
  if u.path=='/':return self.reply((ROOT/'Report.html').read_bytes(),html=True)
  if u.path=='/stats':return self.reply(DATA['stats'])
  if u.path=='/arguments':return self.reply([a for a in DATA['documents'] if q in ' '.join([a['id'],a['group'],(a['topic'] or '').replace('_',' '),*a['units'].values()]).casefold()])
  if u.path=='/operators':return self.reply([r for r in REG['registry'] if q in (r['term']+' '+r['category']).casefold()])
  if u.path=='/invariants':return self.reply(dict(groups=DATA['groups'],logic=DATA['logic'],standards=DATA['standards'],credit=DATA['credit']))
  self.reply({'error':'unknown route'},404)
 def do_POST(self):
  try:
   n=int(self.headers.get('Content-Length',0))
   if not 0<n<=100000 or self.headers.get_content_type()!='application/json':raise ValueError('Use JSON up to 100 KB')
   obj=json.loads(self.rfile.read(n))
   if self.path=='/scan':return self.reply(scan(obj['text']))
   if self.path=='/compare':
    if len(obj['before'])+len(obj['after'])>4000:raise ValueError('4000 characters maximum')
    return self.reply(compare(obj['before'],obj['after']))
   if self.path=='/import':return self.reply(candidates(obj['format'],obj['text']))
   self.reply({'error':'unknown route'},404)
  except (ValueError,TypeError,KeyError,AttributeError) as exc:self.reply({'error':str(exc)},400)
if __name__=='__main__':
 if sys.argv[1:2]==['lookup']:
  url='https://www.args.me/api/v2/arguments?'+urlencode({'query':' '.join(sys.argv[2:]),'pageSize':10})
  print(json.dumps(dict(source=url,**candidates('args',get(url).decode())),indent=2))
 else:
  http=ThreadingHTTPServer(('127.0.0.1',8765),Handler)
  print('http://127.0.0.1:8765/')
  if '--open' in sys.argv:webbrowser.open('http://127.0.0.1:8765/')
  http.serve_forever()
