"""Loopback-only local review tool. No external calls unless live mode is selected."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sqlite3
from urllib.parse import urlsplit, parse_qs
import webbrowser
import engine as e


def page(snapshot=None):
    body=(e.ROOT/"index.html").read_text(encoding="utf8")
    return body.replace("/*SNAPSHOT*/ null",json.dumps(snapshot,ensure_ascii=False).replace("<",r"\u003c"))


class Handler(BaseHTTPRequestHandler):
    def send(self, value, status=200, html=False):
        raw=(value if html else json.dumps(value,ensure_ascii=False)).encode()
        self.send_response(status)
        self.send_header("Content-Type",("text/html" if html else "application/json")+"; charset=utf-8")
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Content-Security-Policy","default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
        self.send_header("Content-Length",str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def handle_request(self, write):
        if self.headers.get("Host")!=self.server.host:
            return self.send({"error":"Invalid host"},403)
        db=self.server.db
        url=urlsplit(self.path)
        rid=parse_qs(url.query).get("id",[""])[0]
        try:
            if not write:
                if url.path=="/":
                    return self.send(page(),html=True)
                if url.path=="/runs":
                    with e.connect(db) as con:
                        return self.send([dict(row) for row in con.execute(
                            "SELECT id,title,created,mode FROM runs ORDER BY rowid DESC")])
                if url.path=="/bits":
                    return self.send([dict(id=b["id"],name=b["name"],version=b["version"]) for b in e.question_sets()])
                if url.path=="/data":
                    return self.send(e.snapshot(db,rid))
                if url.path=="/packet":
                    return self.send(e.prompt(e.get_run(db,rid),range(1,14)))
                if url.path=="/portable":
                    return self.send(page(e.snapshot(db,rid)),html=True)
            else:
                if self.headers.get("Origin")!="http://"+self.server.host or self.headers.get_content_type()!="application/json":
                    return self.send({"error":"Invalid origin or type"},403)
                size=int(self.headers["Content-Length"])
                if not 0<size<=8_000_000:
                    raise ValueError("Use JSON under 8 MB")
                data=json.loads(self.rfile.read(size))
                if url.path=="/start":
                    rid=e.start(db,data["title"],data["paper"],data["sources"],data["mode"],data["batch"],bit=data.get("bit","spine-default"))
                    return self.send({"id":rid})
                if url.path=="/rule":
                    e.rule(db,rid,**{k:data[k] for k in ("step","axis","choice","value","reviewer","reason")})
                    return self.send({"ok":True})
                if url.path=="/import":
                    run=e.get_run(db,rid)
                    if run["mode"]!="manual" or len(e.snapshot(db,rid)["rows"][-1]["readers"])<2:
                        raise ValueError("Wait for a manual run to finish its Python checks")
                    e.accept(db,run,range(1,14),data)
                    return self.send({"ok":True})
            self.send({"error":"Unknown endpoint"},404)
        except sqlite3.IntegrityError:
            self.send({"error":"Already recorded. Start a fresh run for another review."},409)
        except (ValueError,KeyError,TypeError,AttributeError) as exc:
            self.send({"error":str(exc)},400)

    def do_GET(self):
        self.handle_request(False)

    def do_POST(self):
        self.handle_request(True)


def serve(db,port,open_browser):
    e.setup(db)
    e.recover(db)
    with e.connect(db) as con:
        if not con.execute("SELECT 1 FROM runs LIMIT 1").fetchone():
            e.start(db,"","",mode="example",background=False)
    with ThreadingHTTPServer(("127.0.0.1",port),Handler) as server:
        server.db=db
        server.host=f"127.0.0.1:{server.server_port}"
        url="http://"+server.host
        print(url,flush=True)
        if open_browser:
            webbrowser.open(url)
        server.serve_forever()


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--db",type=Path,default=e.ROOT/"reviews.sqlite")
    p.add_argument("--port",type=int,default=8765)
    p.add_argument("--open",action="store_true")
    a=p.parse_args()
    serve(a.db,a.port,a.open)
