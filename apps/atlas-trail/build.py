"""Build a portable annotated copy of the supplied Consilience Atlas."""
from pathlib import Path
import hashlib
import sys
import json

here = Path(__file__).parent
source, output, *options = map(Path, sys.argv[1:])
html = source.read_text(encoding="utf8")
data = html.split('<script id="atlas-data" type="application/json">')[1].split('</script>')[0]
version = hashlib.sha256(data.encode()).hexdigest()
saved, reviews = [], {}
if options:
    # A graph exported from the same original Atlas can carry local revisions
    # across browsers. Never interpret an exported record as executable HTML.
    sys.path.insert(0, str(here.parent.parent / "pipeline"))
    from atlas_review import audit
    graph_path, *optional = options
    graph = json.loads(graph_path.read_text(encoding="utf8"))
    if graph["atlas"] != version:
        raise ValueError("Graph belongs to a different Atlas version")
    cases, peers = [json.loads(p.read_text(encoding="utf8")) for p in optional] + [{}]*(2-len(optional))
    reviews = audit(graph, cases, peers)["events"]
    legacy = f"orbits.trail.{version}.original-"
    saved = [e for e in graph["nodes"] if e["type"] == "event" and not e["id"].startswith(legacy)]
lines = []
for line in html.splitlines():
    if line.startswith(("function noteForm(", " const f=$('note');", "$('allchanges').onclick", "$('download').onclick")):
        if line.startswith("function noteForm("):
            lines.append("function noteForm(){return ''}")
        if line.startswith(" const f="):
            lines.append("}")
        continue
    lines.append(line)
html = "\n".join(lines)
marker = "window.addEventListener('hashchange'"
assert html.count(marker) == 1 and "fetch('/note'" not in html
html = html.replace('<script>\'use strict\';', '''<script id="saved-trail" type="application/json">[]</script>
<script>'use strict';
const pristine='<!doctype html>\\n'+document.documentElement.outerHTML;''')
html = html.replace('</head>', '<style>'+ (here/'trail.css').read_text()+'</style></head>')
html = html.replace(marker, (here/'trail.js').read_text().replace('ATLAS_DIGEST', version)+'\n'+marker)
def embedded(value):
    return json.dumps(value, ensure_ascii=False).replace("<", r"\u003c")


html = html.replace('id="saved-trail" type="application/json">[]',
                    'id="saved-trail" type="application/json">'+embedded(saved))
html = html.replace("/*PYTHON_REPORT*/{}", embedded(reviews))
with output.open('x', encoding='utf8') as out:
    out.write(html)
