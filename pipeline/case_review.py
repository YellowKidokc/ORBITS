"""Trace the reach of evidence separately from the grade of its source."""
from collections import defaultdict, deque
from datetime import date
from hashlib import sha256
from html import escape
import json

from standing import qualifies, standing

ROLES = ("Direct", "Attribution", "Premise", "Limit", "Analogy", "Unknown")


def text(value):
    return isinstance(value, str) and bool(value.strip())


def fingerprint(data):
    return sha256(json.dumps(data, sort_keys=True, ensure_ascii=False,
                             separators=(",", ":")).encode()).hexdigest()


def grade_index(rows):
    """A duplicate grade cannot resolve a conflict by overwriting the first."""
    result = defaultdict(dict)
    for row in rows:
        name = str(row.get("case", "")).split()
        i = row.get("support_index")
        if not name or type(i) is not int or i < 0:
            continue
        grades = result[name[0].strip("#")]
        grades[i] = row if i not in grades else {}
    return result


def review_index(rows):
    result = {}
    for row in rows:
        key = row["binding"]
        if key in result:
            raise ValueError("Conflicting reviews for " + key)
        result[key] = row
    return result


class ImpactIndex(defaultdict):
    """Separate evidential paths from the broader set affected by corrections."""
    def __init__(self):
        super().__init__(set)
        self.reasons = defaultdict(dict)


def impact_index(links):
    edges = ImpactIndex()
    for link in links:
        source, target = link["from"], link["to"]
        kind = link["type"].lower().replace("-", " ")
        if kind == "depends on":
            source, target = target, source
        elif kind not in ("supports", "challenges"):
            continue
        edges[source].add(target)
        if kind != "challenges":
            edges.reasons[source].setdefault(target, []).append(link)
    return edges


def loop_trace(edges, start):
    """One shortest proposed support loop, retaining original link directions."""
    graph = edges.reasons
    queue = deque([start])
    parent = {start: None}
    while queue:
        current = queue.popleft()
        for target in sorted(graph.get(current, {})):
            if target == start:
                path = [current]
                while path[-1] != start:
                    path.append(parent[path[-1]])
                path.reverse()
                path.append(start)
                return [dict(source=a, target=b, proposals=graph[a][b])
                        for a,b in zip(path, path[1:])]
            if target not in parent:
                parent[target] = current
                queue.append(target)
    return []


def downstream(edges, start):
    seen = set()
    todo = list(edges.get(start, ()))
    while todo:
        current = todo.pop()
        if current not in seen:
            seen.add(current)
            todo.extend(edges.get(current, ()))
    return sorted(seen - {start})


def accepted(review):
    if not review or review.get("role") != "Direct":
        return False
    if not all(text(review.get(k)) for k in ("reviewer", "citation", "reason", "date")):
        return False
    try:
        date.fromisoformat(review["date"])
    except ValueError:
        return False
    return True


def assess(case_id, case, grades, spans, revision, reviews, edges):
    checks = []
    approved = set()
    claim_ids = case.get("claim_sentences", [])
    for index, item in enumerate(case.get("support", [])):
        grade = grades.get(index, {})
        ids = item.get("sentences", [])
        references = claim_ids + ids
        located = bool(claim_ids and ids and all(text(spans.get(k)) for k in references))
        binding = fingerprint([revision, case_id, case["claim"], claim_ids, index, item,
                               grade, [spans.get(k) for k in references]])
        review = reviews.get(binding)
        if review and (review.get("case") != case_id or review.get("index") != index
                       or review.get("claim") != case["claim"] or review.get("sentences") != ids
                       or review.get("item") != item.get("label", "")):
            raise ValueError(f"Review fields do not match {case_id} item {index}")
        proposed = item.get("role", "Unknown")
        eligible = item.get("kind") in ("evidence", "testimony", "story", "scripture")
        if not located:
            reason = "Missing claim or support passage"
        elif not eligible:
            reason = "Argument or proof requires separate evaluation"
        elif not qualifies(grade):
            reason = "Source grade incomplete or ineligible"
        elif grade.get("checkable") != "yes":
            reason = "Only partially checkable"
        elif not accepted(review):
            reason = "Direct relevance has not been confirmed"
        else:
            approved.add(index)
            reason = "Reviewed direct support"
        checks.append(dict(index=index, binding=binding, reason=reason,
                           proposed_role=proposed if proposed in ROLES else "Unknown",
                           counted=index in approved, review=review))
    result, origins = standing(case, grades, approved=approved)
    affected = downstream(edges, case_id)
    trace = loop_trace(edges, case_id) if edges else []
    return dict(standing=result, source_keys=origins, checks=checks,
                downstream=affected, cycle=bool(trace), loop=trace, evaluation="not_checked")


def review_rows(case_id, case, assessment):
    for check, item in zip(assessment["checks"], case.get("support", [])):
        yield dict(binding=check["binding"], case=case_id, claim=case["claim"],
                   index=check["index"], item=item.get("label", ""),
                   sentences=item.get("sentences", []), role="Unknown", reviewer="",
                   date="", citation="", reason="")


def render_review(case, assessment, spans):
    def esc(value):
        return escape(str(value))

    def passages(ids):
        return "".join(f"<p><code>{esc(k)}</code> {esc(spans.get(k, 'Unresolved'))}</p>"
                       for k in ids)

    parts = ["<details><summary>Trace the reasoning</summary>",
             passages(case.get("claim_sentences", []))]
    for item, check in zip(case.get("support", []), assessment["checks"]):
        parts.append(f'<h4>{esc(item.get("label",""))}</h4>')
        parts.append(passages(item.get("sentences", [])))
        parts.append(f'<p>Proposed role · {esc(check["proposed_role"])}. {esc(check["reason"])}.</p>')
        if check["review"]:
            r = check["review"]
            parts.append("<p>" + " · ".join(esc(r.get(k,"")) for k in
                         ("role","reason","citation","reviewer","date")) + "</p>")
    for field, label in (("bridge", "Premise needed"), ("rival", "Rival explanation"),
                         ("discriminator", "What could distinguish them")):
        parts.append(f'<p><b>{label}</b> · {esc(case.get(field) or "Open")}</p>')
    for test in case.get("tests", []):
        label = "Stated falsifier" if test.get("kind") == "kill-condition" else "Challenge or limit"
        parts.append(f'<p><b>{label}</b> · {esc(test.get("label",""))}</p>')
        parts.append(passages(test.get("sentences", [])))
    parts.append("<p>Recheck if this claim changes · " +
                 esc(", ".join(assessment["downstream"]) or "No linked cases") + "</p>")
    if assessment["cycle"]:
        parts.append("<h4>Possible circular support</h4><p>Check each arrow against its reason. "
                     "Check for outside evidence before drawing a conclusion.</p><ol>")
        for step in assessment["loop"]:
            parts.append(f'<li>{esc(step["source"])} → {esc(step["target"])}')
            for link in step["proposals"]:
                parts.append(f'<p>{esc(link["from"])} {esc(link["type"])} {esc(link["to"])}'
                             f' · {esc(link.get("why") or "Reason missing")}</p>')
            parts.append("</li>")
        parts.append("</ol>")
    return "".join(parts) + "</details>"
