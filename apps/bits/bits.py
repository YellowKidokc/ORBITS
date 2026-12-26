"""Load ORBITS bits. The 13 levels are fixed; a bit changes what is asked or done at them.

python bits.py            list the available bits
python bits.py FILE.json  check a bit file
"""
from hashlib import sha256
import json
from pathlib import Path
import re
import sys

HERE = Path(__file__).resolve().parent
APPS = HERE.parent
SCHEMA = "orbits.bit.v1"
LEVELS = ["Foundation", "Axiom", "Definition", "Proposition", "Dependency", "Derivation", "Evidence",
          "Support", "Challenge", "Alternative", "Interpretation", "ORBITS check", "Assessment"]
METHODS = ("words",)


def digest(bit):
    """Fingerprint of what the bit asks or does. The display name and note are left out."""
    core = {k: bit[k] for k in ("id", "version", "kind", "levels", "method", "terms") if k in bit}
    return sha256(json.dumps(core, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()


def check(bit):
    """Return the bit with its digest, or say why it does not fit the spine."""
    if not isinstance(bit, dict) or bit.get("schema") != SCHEMA:
        raise ValueError("Expected " + SCHEMA)
    for key in ("id", "version", "name"):
        if not isinstance(bit.get(key), str) or not bit[key].strip():
            raise ValueError("Missing " + key)
    levels = bit.get("levels")
    if not isinstance(levels, list) or any(not isinstance(x, dict) for x in levels):
        raise ValueError("Missing levels")
    orders = [x.get("order") for x in levels]
    if any(type(n) is not int or not 1 <= n <= 13 for n in orders) or orders != sorted(set(orders)):
        raise ValueError("Levels must stay in order from 1 to 13")
    for level in levels:
        if level.get("label") != LEVELS[level["order"] - 1]:
            raise ValueError(f"Level {level['order']} must stay named {LEVELS[level['order'] - 1]}")
        asked = level.get("questions")
        if not isinstance(asked, list) or not asked or any(not isinstance(q, str) or not q.strip() for q in asked):
            raise ValueError(level["label"] + " needs at least one question")
    if bit.get("kind") == "questions":
        if orders != list(range(1, 14)):
            raise ValueError("A question set needs all 13 levels")
    elif bit.get("kind") == "method":
        if bit.get("method") not in METHODS:
            raise ValueError("Unknown method")
        terms = bit.get("terms")
        if not isinstance(terms, list) or not terms or any(
                not isinstance(t, dict) or not isinstance(t.get("question"), str)
                or not isinstance(t.get("group"), str) or not isinstance(t.get("words"), list)
                or not t["words"] or any(not isinstance(w, str) or not w.strip() for w in t["words"]) for t in terms):
            raise ValueError("A word method needs groups of words, each with a question")
    else:
        raise ValueError("kind must be questions or method")
    return {**bit, "digest": digest(bit)}


def _json(path):
    return json.loads(path.read_text(encoding="utf8"))


def builtin():
    """The three existing question sets, read from the files that already hold them."""
    def make(id, name, note, levels):
        return dict(schema=SCHEMA, id=id, version="1", name=name, note=note, kind="questions", levels=levels)
    for id, name, note, path in (
            ("spine-default", "SPINE", "The default. Questions from spine.json.", APPS / "guided" / "spine.json"),
            ("review-questions", "Review questions", "The earlier wording of the review apps.",
             APPS / "variants" / "questions-review.json")):
        yield make(id, name, note, [dict(order=x["order"], label=x["label"], questions=[x["question"]])
                                    for x in _json(path)["levels"]])
    rows = _json(APPS / "guided" / "template.json")["companion"]["levels"]
    yield make("kimi-report", "Kimi report questions", "The discovery questions in Kimi's report template.",
               [dict(order=i, label=x["level"], questions=x["questions"]) for i, x in enumerate(rows, 1)])


def load(folder=HERE):
    """All bits: the three built-in sets, then every JSON file in this folder."""
    found = [check(b) for b in builtin()] + [check(_json(p)) for p in sorted(folder.glob("*.json"))]
    seen = {}
    for bit in found:
        key = bit["id"], bit["version"]
        if key in seen:
            raise ValueError(f"Two bits share {key[0]} version {key[1]}. Raise the version of the changed one")
        seen[key] = bit
    return found


def pairs(bit):
    """(label, question) for each level, as the review queue uses them."""
    return [(x["label"], " ".join(x["questions"])) for x in bit["levels"]]


def find(name):
    for bit in load():
        if bit["id"] == name:
            return bit
    raise ValueError("Unknown question set")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        try:
            b = check(_json(Path(sys.argv[1])))
        except (ValueError, OSError) as exc:
            sys.exit(f"Not a usable bit. {exc}")
        print("Fits the spine ·", b["name"], "version", b["version"], b["digest"][:12])
    else:
        for b in load():
            print(f"{b['id']:18} v{b['version']}  {b['kind']:9} {b['digest'][:12]}  {b['name']}")
