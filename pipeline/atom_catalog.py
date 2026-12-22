"""Use the versioned ORBITS lens vocabulary for local, reviewable suggestions."""
import argparse
import hashlib
import json
import re
from functools import lru_cache
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "atoms/out/orbits_atoms.jsonl"
WEB_INDEX = ROOT / "apps/paper-analysis/contracts/atom-index.json"

# Suppress known lexical collisions without editing the extracted vocabulary.
EXCLUDE = {
    "SENSE.B.dose": r"^(time|limits?)$",
    "SENSE.B.eligibility": r"^evidence$",
    "SENSE.S.disposition": r"^will$",
    "SENSE.I.algebra": r"^(bounds?|boundaries|boundary|united|unity)$",
    "SENSE.I.consistency": r"^consistently$",
    "SENSE.T.standing": r"^cost$",
    "SENSE.S.standing": r"^cost$",
    "SENSE.T.regime": r"^cross$",
    "SENSE.R.record": r"^logic",
    "SENSE.S.capacity": r"^authors?$",
    "SENSE.B.jurisdiction": r"^authors?$",
}


def build_index(source=SOURCE):
    raw = source.read_bytes()
    atoms = {}
    for line in raw.splitlines():
        atom = json.loads(line)
        key = atom["@id"]
        if key in atoms or key != "tp:orbits/" + atom["nodeID"]:
            raise ValueError(f"Invalid or duplicate atom {key}")
        if atom["provenance"]["mode"] != "E":
            raise ValueError(f"Expected extracted reference for {key}")
        atoms[key] = atom
    version, = {a["version"] for a in atoms.values()}
    senses, concepts, vocabulary = {}, {}, {}
    for key, atom in atoms.items():
        kind = atom["nodeType"]
        edges = atom["edges"]
        for edge in edges:
            if edge["target"] not in atoms:
                raise ValueError(f"Dangling atom link from {key}")
        if kind == "lens_sense":
            lens, = [atoms[e["target"]] for e in edges if e["type"] == "sense_of"]
            if lens["nodeType"] != "lens":
                raise ValueError(f"Missing lens for {key}")
            pattern = atom["search_pattern"]
            if not pattern.startswith("(?i)") or re.compile(pattern).search(""):
                raise ValueError(f"Invalid pattern for {key}")
            senses[key] = dict(name=atom["name"], lens=lens["@id"], question=atom["statementPlain"],
                               pattern=pattern[4:], exclude=EXCLUDE.get(atom["nodeID"]))
        elif kind == "catalog_term":
            for edge in edges:
                if edge["type"] == "indexed_under":
                    vocabulary.setdefault(edge["target"], {}).setdefault(atom["name"].lower(), []).append(key)
        elif kind in ("lens", "story_state", "gate", "rule"):
            concepts[atom["nodeID"]] = dict(id=key, name=atom["name"], question=atom["statementPlain"])
    for key, sense in senses.items():
        sense["terms"] = vocabulary.get(key, {})
    return dict(registry=dict(version=version, sha256=hashlib.sha256(raw).hexdigest(),
                              count=len(atoms), status="REVIEW_REQUIRED", mode="E"),
                senses=senses, concepts=concepts)


@lru_cache(maxsize=1)
def catalog():
    return build_index()


@lru_cache(maxsize=1)
def patterns():
    return [(key, s, re.compile(s["pattern"], re.I),
             re.compile(s["exclude"], re.I) if s["exclude"] else None)
            for key, s in catalog()["senses"].items()]


def candidates(text):
    """Lexical matches only. Offsets count Unicode code points within this exact text."""
    # Ignore the target portion of Obsidian aliases and document field labels.
    hidden = [(m.start(), m.end()) for m in re.finditer(
        r"\[\[[^\]\n|]+\||^\s*(?:field|witnesses)\s*:", text, re.I | re.M)]
    matches = []
    for key, sense, pattern, exclude in patterns():
        for hit in pattern.finditer(text):
            word = hit.group()
            if exclude and exclude.search(word):
                continue
            if any(a <= hit.start() < b for a, b in hidden):
                continue
            matches.append(dict(atom_id=key, name=sense["name"], lens_id=sense["lens"],
                                quote=word, start=hit.start(), end=hit.end(),
                                catalog_ids=sense["terms"].get(word.lower(), []),
                                mode="C", status="REVIEW_REQUIRED"))
    return sorted(matches, key=lambda m: (m["start"], m["atom_id"]))


def classify_case(case, passages):
    """Retain the role of each source passage, including opposing material."""
    groups = [("claim", case.get("claim_sentences", []))]
    for field in ("support", "tests"):
        groups.extend((f"{field}.{i}", item.get("sentences", []))
                      for i, item in enumerate(case.get(field, [])))
    roles = {}
    for role, ids in groups:
        for sid in ids:
            roles.setdefault(sid, []).append(role)
    return [dict(sentence=sid, roles=roles[sid], **hit) for sid in roles
            if sid in passages for hit in candidates(passages[sid])]


def render_atoms(matches):
    if not matches:
        return "<p>No lens matches in the linked passages.</p>"
    parts = [f'<details class="matches"><summary>Lens suggestions · {len(matches)} total</summary>' ,
             "<p>Word matches for review. Check negation, scope and context.</p><ul>"]
    for hit in matches:
        sense = catalog()["senses"][hit["atom_id"]]
        lens = catalog()["concepts"][sense["lens"].split("/")[-1]]
        parts.append(f'<li data-atom="{escape(hit["atom_id"])}"><code>{escape(hit["sentence"])}</code> · {escape(", ".join(hit["roles"]))}'
                     f' · “{escape(hit["quote"])}” · {escape(lens["name"])} · '
                     f'<strong>{escape(hit["name"])}</strong> — {escape(sense["question"])}</li>')
    return "".join(parts) + "</ul></details>"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="Refresh the bundled web vocabulary")
    args = parser.parse_args()
    output = json.dumps(catalog(), ensure_ascii=False, indent=2) + "\n"
    if args.write:
        WEB_INDEX.write_text(output, encoding="utf8")
    elif WEB_INDEX.read_text(encoding="utf8") != output:
        raise SystemExit("Stale atom index. Run python3 pipeline/atom_catalog.py --write")
    print(catalog()["registry"], len(patterns()), "lens senses")
