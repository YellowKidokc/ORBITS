"""Offline 7Q workbook adapter. Rubric outputs never set ORBITS Case standing."""
import argparse
from hashlib import sha256
from io import BytesIO
import json
import math
from pathlib import Path
import re

# Each row list starts with the cells used by the sheet's completion indicator.
# Remaining cells are retained even when they do not contribute to completion.
FORWARD = {
    "Identity": (3, [11, 12, 14, 13, 15]),
    "Domain": (2, [19, 21, 20, 22]),
    "Assertion": (2, [27, 29, 28, 30, 31]),
    "Evidence": (4, [36, 37, 38, 41, 39, 40, 42]),
    "Dependencies": (3, [47, 48, 49, 46]),
    "Consequences": (2, [54, 55, 56, 57]),
    "Falsification": (3, [61, 65, 67, 62, 63, 64, 66]),
}
REVERSE = {
    "Falsification": (2, [10, 15, 11, 12, 13, 14, 16]),
    "Consequences": (2, [21, 22, 23, 24, 25]),
    "Dependencies": (2, [30, 33, 31, 32, 34, 35]),
    "Evidence": (2, [40, 46, 41, 42, 43, 44, 45]),
    "Assertion": (2, [51, 54, 52, 53, 55]),
    "Domain": (2, [60, 61, 62, 63, 64]),
    "Identity": (2, [69, 70, 71, 72, 73]),
}
GATES = {
    "Identity": [8, 9, 10], "Type": [14, 15, 16],
    "Strength": [21, 22, 23, 27, 28, 29, 33, 34, 35, 36],
    "Linkage": list(range(48, 53)), "Vulnerabilities": list(range(56, 63)),
}


def present(x):
    return x is not None and str(x).strip() != ""


def review(cells, layout):
    steps = []
    for name, (count, rows) in layout.items():
        missing = [f"C{i}" for i in rows[:count] if not present(cells.get(i))]
        steps.append(dict(question=name, missing=missing, complete=not missing))
    return dict(steps=steps, completed=sum(s["complete"] for s in steps))


def band(value, levels):
    if value is not None:
        return next(label for cutoff, label in levels if value >= cutoff)


def forward(cells):
    """Mirror 7Q Engine C72:C80, retaining raw logic before the composite cap."""
    def c(i):
        return str(cells.get(i) if present(cells.get(i)) else "").strip().lower()

    branch, tested = c(65), c(67)
    tier, replication = c(37), c(41)
    evidence = {
        "tier_1": {"replicated": 1, "partial": .8}.get(replication, .9),
        "tier_2": {"replicated": .7, "partial": .4, "unreplicated": .4}.get(replication, .5),
        "tier_3": .2,
    }
    survival = {"alive": {"true": 1, "false": .6}.get(tested, .5),
                "problematic": .3, "dead": 0, "untested": .4}
    dependency = {"axiom": {"survive_independently": 1, "degrade_gracefully": .8,
                            "collapse_immediately": .6}.get(c(49), .5),
                  "brute_fact": .5, "circularity": .1, "open": 0}
    logic = 1 if "mathematical" in c(36) else .8 if "logical" in c(36) else .3
    if c(28) in ("mathematical", "precise"):
        logic += .2
    coherence = {"iso-confirmed": 1, "iso-parallel": .6, "iso-analogy": .3}
    scores = dict(S=survival.get(branch, .5) if branch else None,
                  E=evidence.get(tier, 0) if tier else None,
                  L=min(1, logic) if c(36) else None,
                  D=dependency.get(c(48), .5) if c(48) else None,
                  P=(.75 if c(56) else 1) if c(55) else None,
                  C=coherence.get(c(22), 0) if c(22) else None)
    value = math.fsum(scores.values()) / 6 if None not in scores.values() else None
    result = review(cells, FORWARD)
    result.update(posture=c(6) == "true", scores=scores, raw_logic=logic if c(36) else None,
                  workbook_T=value, workbook_band=band(value, [
                      (.85, "Established"), (.65, "Well supported"), (.4, "Tentative"),
                      (.15, "Speculative"), (0, "Unsupported")]))
    result["ready_for_review"] = result["posture"] and result["completed"] == 7
    return result


def number(value, row):
    if not present(value):
        return None
    match = re.search(r"\(([0-9.]+)\)\s*$", str(value))
    try:
        score = float(match[1] if match else str(value))
        if 0 <= score <= 1:
            return score
    except ValueError:
        pass
    raise ValueError(f"C{row} needs a score between 0 and 1")


def reverse(cells):
    result = review(cells, REVERSE)
    result["posture"] = str(cells.get(7)).lower() == "true"
    # F10:F16 reuses C55 five times. Retain a diagnostic, never infer a verdict.
    components = [number(cells.get(row), row) if present(cells.get(trigger)) else 0
                  for trigger, row in [(10, 55), (21, 55), (30, 55), (40, 42),
                                       (51, 55), (61, 55), (69, 72)]]
    values = [v if v is not None else 0 for v in components]
    result["workbook_reverse_T"] = math.fsum(values)/7 if any(values) else None
    result["ready_for_review"] = result["posture"] and result["completed"] == 7
    return result


def evidence(cells):
    def channel(start, weights):
        values = [number(cells.get(start+i), start+i) for i in range(len(weights))]
        if None not in values:
            return math.fsum(v*w for v, w in zip(values, weights))
    ps = channel(21, (.4, .3, .3))
    ed = channel(27, (.4, .3, .3))
    ec = channel(33, (.25,)*4)
    cf = (.5+.5*ed)*(.5+.5*ec) if None not in (ed, ec) else None
    strength = ps*cf if None not in (cf, ps) else None
    return dict(PS=ps, ED=ed, EC=ec, CF=cf, E_final=strength,
                strength_band=band(strength, [(.7, "Strong"), (.4, "Moderate"),
                                              (.15, "Weak"), (0, "Insufficient")]))


def read_workbook(path):
    from openpyxl import load_workbook
    raw = Path(path).read_bytes()
    book = load_workbook(BytesIO(raw), read_only=True, keep_links=False)
    result = dict(schema="orbits.7q.v1", source=Path(path).name, sha256=sha256(raw).hexdigest(),
                  notes=["Scores describe workbook rules only. They do not verify claims.",
                         "Reverse F10:F16 uses strength C55 for five of seven terms.",
                         "Forward P checks text presence, not prediction outcomes."])
    try:
        for sheet, key, groups, compute in [
            ("7Q Engine", "forward", {"Posture": [6], **{k:v[1] for k,v in FORWARD.items()}}, forward),
            ("7Q Reverse", "reverse", {"Posture": [7], **{k:v[1] for k,v in REVERSE.items()}}, reverse),
            ("Evidence Calculator", "evidence", GATES, evidence),
        ]:
            rows = dict(enumerate(book[sheet].iter_rows(max_col=3, values_only=True), 1))
            if not str(rows[1][1]).startswith(("7Q ENGINE", "7Q REVERSE", "EVIDENCE CLASSIFICATION")):
                raise ValueError(f"Unexpected template for {sheet}")
            fields, cells = {}, {}
            for section, indices in groups.items():
                for i in indices:
                    _, label, value = rows[i]
                    if not label or str(value).startswith("="):
                        raise ValueError(f"Check {sheet} row {i}. Expected a label and literal input.")
                    cells[i] = value
                    fields[f"C{i}"] = dict(section=section, label=label.strip(), value=value)
            result[key] = dict(sheet=sheet, fields=fields, **compute(cells))
            if key == "forward":
                result["examples"] = examples(rows)
    finally:
        book.close()
    result["comparison"] = []
    for question in FORWARD:
        pair = {"question": question}
        for side in ("forward", "reverse"):
            pair[side] = [address for address, field in result[side]["fields"].items()
                          if field["section"] == question and present(field["value"])]
        pair["status"] = "needs comparison" if pair["forward"] and pair["reverse"] else "missing input"
        result["comparison"].append(pair)
    return result


def examples(rows):
    """The first worked example has an extra UUID at C87."""
    out = []
    indices = sorted(i for _, group in FORWARD.values() for i in group)
    for start in (88, 128, 168, 208, 248):
        if start+36 not in rows or not rows[start][2]:
            continue
        cells = {i: rows[start+j][2] for j, i in enumerate(indices)}
        cells[6] = rows[start-(2 if start == 88 else 1)][2]
        reported = str(rows[start+36][2])
        match = re.search(r"T\s*=\s*([\d.]+)", reported)
        if not match:
            continue
        calc = forward(cells)
        ref = float(match[1])
        value = calc["workbook_T"]
        delta = round(value-ref, 6) if value is not None else None
        supplied = {}
        for key, expression in re.findall(r"([SELDPC])=([^ ]+)", str(rows[start+36][1])):
            final = re.search(r"([0-9]+(?:\.[0-9]+)?)$", expression)
            if final:
                supplied[key] = float(final[1])
        differences = {k: {"reported": v, "computed": calc["scores"][k]}
                       for k, v in supplied.items() if v != calc["scores"][k]}
        out.append(dict(label=cells[11], component_changes=differences, source_cell=f"C{start+36}", reported=ref,
                        delta=delta, discrepancy=delta is None or abs(delta) > .0005, **calc))
    return out


def attach(record, case_id, report):
    if record.get("schema") != "orbits.record.v1":
        raise ValueError("Expected orbits.record.v1")
    if sum(case["id"] == case_id for case in record["cases"]) != 1:
        raise ValueError("Choose one existing Case ID")
    links = record.get("sevenq_reviews", [])
    if any(x["case_id"] == case_id and x["report"]["sha256"] == report["sha256"] for x in links):
        return record
    return {**record, "sevenq_reviews": [*links, dict(case_id=case_id, mode="G",
                                                      status="proposed", report=report)]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    parser.add_argument("--record", type=Path)
    parser.add_argument("--case")
    args = parser.parse_args()
    if bool(args.record) != bool(args.case):
        parser.error("Provide --record and --case together")
    result = read_workbook(args.workbook)
    if args.record:
        result = attach(json.loads(args.record.read_text(encoding="utf8")), args.case, result)
    print(json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False, default=str))


if __name__ == "__main__":
    main()
