"""Loopback only. No network research or storage of review content."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit,parse_qs
import json,webbrowser
ROOT=Path(__file__).resolve().parent
DATA=ROOT/'corpus.json'
if not DATA.exists():DATA=ROOT.parent/'argument_lab'/'corpus.json'
if not DATA.exists():DATA=ROOT.parent/'argument_lab'/'starter'/'corpus.json'
docs=json.loads(DATA.read_text(encoding='utf8'))['documents']
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        url=urlsplit(self.path)
        if url.path=='/':
            payload=next(p for p in (ROOT/'Review.html',ROOT/'public'/'index.html') if p.exists()).read_bytes()
            mime='text/html'
        elif url.path=='/arguments':
            q=parse_qs(url.query).get('q',[''])[0].strip().casefold()
            rows=[{k:x[k] for k in ['id','units','source','topic','stance']} for x in docs
                  if q and q in ' '.join([x['id'],(x['topic'] or '').replace('_',' '),*x['units'].values()]).casefold()]
            payload=json.dumps(rows).encode()
            mime='application/json'
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Content-Length',str(len(payload)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Frame-Options','DENY')
        self.end_headers()
        self.wfile.write(payload)
    def log_message(self,*args):pass
if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',8776),Handler) as srv:
        print('ORBITS  http://127.0.0.1:8776/  Keep this window open during review.')
        webbrowser.open('http://127.0.0.1:8776/')
        srv.serve_forever()
