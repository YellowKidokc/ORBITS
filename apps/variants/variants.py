"""Build an offline variant explorer from a folder of data. Python 3.10+, standard library."""
import argparse
from collections import defaultdict, deque
from hashlib import sha256
import json
from pathlib import Path
from resolution import policy
import sys

HERE = Path(__file__).resolve().parent


def text(value):
    return value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, indent=2)


def item(key, title, kind, value, status=""):
    return dict(id=key, title=title, kind=kind, text=text(value), status=status)


def atlas(data):
    maps = defaultdict(list)
    lookup = {}
    for n in data["nodes"]:
        if n["type"] == "claim":
            lookup[n["id"]] = (n["map"], n["at"])
            maps[n["map"]].append(item(n["at"], n["title"], "Claim", n["claim"]))
    edges = defaultdict(list)
    for e in data["edges"]:
        if e["source"] in lookup and e["target"] in lookup:
            left, a = lookup[e["source"]]
            right, b = lookup[e["target"]]
            if left == right:
                edges[left].append([a, b, e["kind"]])
    for key, nodes in maps.items():
        yield dict(name="Atlas · " + key.title(), nodes=nodes, edges=edges[key],
                   basis="Atlas arrows, followed from source to target. Arrows can represent order or association.")


def graph(data, name):
    """Claims and their current answers from the workbench graph. Replaced answers stay in the file."""
    gone = {r["replaces"] for r in data["readings"] if r["replaces"]}
    now = [r for r in data["readings"] if r["id"] not in gone and r["answer"].strip()]
    ids = {r["id"] for r in now}
    after = {r["replaces"]: r["id"] for r in data["readings"] if r["replaces"]}
    bits = {b["digest"]: b["name"] + " v" + b["version"] for b in data["bits"]}

    def latest(key):
        while key in after:
            key = after[key]
        return key
    nodes = [item(c["id"], c["wordings"][-1]["text"], "Claim", c["wordings"][-1]["text"]) for c in data["cases"]]
    nodes += [item(r["id"], f"Level {r['level']} · {r['reader']}", bits.get(r["bit"], "Question set not recorded"),
                   r["answer"], r["status"]) for r in now]
    links = []
    for r in now:
        links += [[latest(d), r["id"], "relied on"] for d in r["depends_on"] if latest(d) in ids]
        links.append([r["id"], r["case"], "answers"])
    for l in data["links"]:
        if not l.get("withdrawn"):
            a, b = l["from"], l["to"]
            links.append([b, a, l["type"]] if l["type"] == "Depends on" else [a, b, l["type"]])
    return dict(name=name, nodes=nodes, edges=links,
                basis="Current answers and claim links from the shared graph. Arrows run from what is relied on to what relies on it.")


def models(data, name):
    schema = data.get("schema")
    if schema == "orbits.atlas.trail.v1":
        yield from atlas(data)
    elif schema == "orbits.record.v1":
        nodes = [item(c["id"], c["id"], "Case", c["claim"], c.get("standing","")) for c in data["cases"]]
        links = []
        for e in data["links"]:
            a,b = e["from"], e["to"]
            if e["type"].lower().replace("_"," ").replace("-"," ") == "depends on":
                a,b = b,a
            links.append([a,b,e["type"]+" · "+e.get("status","unreviewed")])
        yield dict(name=name, nodes=nodes, edges=links,
                   basis="Case links, including proposals. Dependencies run from premise to dependent.")
    elif schema == "orbits.graph.v1":
        yield graph(data, name)
    elif schema == "orbits.7q.v1":
        for side in ("forward", "reverse", "evidence"):
            rows = data[side]["fields"]
            nodes = [item(k,v["label"],v["section"],v["value"] if v["value"] is not None else "")
                     for k,v in rows.items()]
            yield dict(name=name+" · "+side, nodes=nodes, edges=[],
                       basis="7Q inputs only. No inferred dependencies or recalculated scores.")
    elif schema == "orbits.model.v1":
        yield data
    else:
        raise ValueError("unrecognized model schema")


def prepare(model):
    nodes = model["nodes"]
    ids = set()
    for node in nodes:
        if any(not isinstance(node[k],str) for k in ("id","title","kind","text")):
            raise ValueError("node id, title, kind and text must be strings")
        key = node["id"]
        if not key.strip() or key in ids:
            raise ValueError("missing or duplicate ID: "+key)
        ids.add(key)
    if not ids:
        raise ValueError("no nodes")
    adj = defaultdict(list)
    for a,b,kind in model["edges"]:
        if a not in ids or b not in ids or not isinstance(kind,str):
            raise ValueError(f"invalid link {a} → {b}")
        adj[a].append(b)
    # One shortest route per reachable target, preserving cycles as warnings.
    routes = {}
    cycles = []
    for start in sorted(ids):
        parent = {}
        queue = deque([start])
        cyclic = False
        while queue:
            source = queue.popleft()
            for target in adj[source]:
                if target == start:
                    cyclic = True
                elif target not in parent:
                    parent[target] = source
                    queue.append(target)
        routes[start] = parent
        if cyclic:
            cycles.append(start)
    return dict(name=model["name"], nodes=nodes, edges=model["edges"], routes=routes,
                cycles=cycles, basis=model.get("basis","Declared links, followed from source to target."))


def load(folder):
    result, variants, notices = [], [], []
    for path in sorted(folder.iterdir()):
        if not path.is_file() or path.is_symlink() or path.name.startswith("."):
            continue
        try:
            if path.suffix.lower() not in (".md",".txt",".json"):
                raise ValueError("unsupported file type")
            raw = path.read_bytes()
            source = raw.decode("utf-8-sig")
            if path.suffix.lower() == ".json":
                data = json.loads(source)
                if data.get("schema") == "orbits.variant.v1":
                    variants.append((path.name, data))
                    continue
                choices = models(data, path.stem)
            else:
                choices = [dict(name=path.stem, nodes=[
                    item(str(i),f"Line {i}","Passage",line)
                    for i,line in enumerate(source.splitlines(),1) if line.strip()],
                    edges=[], basis="Line numbers only. Supply a linked model to trace consequences.")]
            for choice in choices:
                m = prepare(choice)
                m.update(source=path.name, digest=sha256(raw).hexdigest(), variants=[])
                result.append(m)
        except (ValueError, KeyError, TypeError, AttributeError, OSError) as exc:
            notices.append(f"{path.name} · {exc}")
    for filename,v in variants:
        try:
            matches = [m for m in result if m["name"] == v["model"] and m["digest"] == v["digest"]]
            if len(matches) != 1:
                raise ValueError("missing or ambiguous model or changed source. Recheck this variant.")
            m = matches[0]
            if not v["changes"] or not isinstance(v["name"], str):
                raise ValueError("empty variant")
            seen = set()
            for change in v["changes"]:
                key = change["id"]
                if key not in m["routes"] or key in seen or change["action"] not in ("withhold","replace"):
                    raise ValueError("unknown or repeated node or operation")
                if change["action"] == "replace" and not isinstance(change["text"],str):
                    raise ValueError("expected replacement text")
                seen.add(key)
            m["variants"].append(v)
        except (ValueError, KeyError, TypeError) as exc:
            notices.append(f"{filename} · {exc}")
    return dict(models=result, notices=notices)


def build(folder, output):
    data = load(folder)
    data["resolution"] = policy()
    for warning in data["notices"]:
        print(warning, file=sys.stderr)
    if not data["models"]:
        raise ValueError("No supported models found")
    if output.resolve().parent == folder.resolve() or output.suffix.lower() != ".html":
        raise ValueError("Choose an HTML file outside the input folder")
    template = (HERE/"viewer.html").read_text(encoding="utf8")
    encoded = json.dumps(data,ensure_ascii=False,allow_nan=False).replace("<",r"\u003c")
    output.write_text(template.replace("/*MODEL_DATA*/ null",encoded),encoding="utf8")
    print(f"{len(data['models'])} models in {output}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder",type=Path,nargs="?",default=HERE/"inputs")
    parser.add_argument("-o",type=Path,default=HERE/"Explore.html")
    args = parser.parse_args()
    build(args.folder,args.o)
