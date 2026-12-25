import json,threading,urllib.request as u
import server as s
from lab import REG,shape,scan,analyze
from collections import Counter
def check():
 d=s.DATA
 assert analyze(d['documents'])==d
 assert len(d['documents'])==len({a['id'] for a in d['documents']})==112
 assert sum(g['count'] for g in d['groups'])==112
 assert sum(t['equivalent'] for t in d['logic'])==5
 for t in d['standards']:
  assert [v['valid'] for v in t['variants']]==[True,True,False]
 for a in d['documents']:
  assert a['renaming_preserves'] and a['edit_changes']
  for key,hits in a['hits'].items():
   for h in hits:assert a['units'][key][h['start']:h['end']]==h['text']
 assert not any(h['term']=='no' for h in scan('Nobody'))
 assert {'only','if','only if'}<={h['term'] for h in scan('ONLY IF')}
 server=s.ThreadingHTTPServer(('127.0.0.1',0),s.Handler)
 threading.Thread(target=server.serve_forever,daemon=True).start()
 def api(path,obj=None):
  return json.load(u.urlopen(u.Request('http://127.0.0.1:%s/'%server.server_port+path,json.dumps(obj).encode() if obj else None,{'Content-Type':'application/json'})))
 try:
  assert api('stats')==d['stats']
  assert len(api('arguments?q=G825a30ff'))==8
  assert len(api('operators?q=since'))>=2
  assert len(api('invariants')['groups'])==72
  assert api('scan',{'text':'only if'})
  assert api('compare',dict(before='all dogs',after='some dogs'))['edits'][0]['before']['text']=='all'
  assert api('import',dict(format='kialo',text='1. Topic\n1.1. Pro: Yes\n1.2. Con: No'))['count']==3
  assert api('import',dict(format='args',text=json.dumps({'arguments':[dict(id='a',conclusion='P',premises=[dict(text='Q',stance='PRO')])]})))['count']==1
 finally:server.shutdown();server.server_close()
 print('Corpus, formal controls and seven API routes passed')
if __name__=='__main__':check()
