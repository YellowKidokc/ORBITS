#!/usr/bin/env python3
"""Migrate ORBITS companion/0.1 into the integrated/0.2 portable envelope.

The original source text and every supplied companion field are preserved. New
fields are explicit review metadata, never inferred findings.
"""
from __future__ import annotations

import copy
import hashlib
import json
import sys
from pathlib import Path

LEVELS = [
    "Foundation", "Axiom", "Definition", "Proposition", "Dependency",
    "Derivation", "Evidence", "Support", "Challenge", "Alternative",
    "Interpretation", "ORBITS check", "Assessment",
]
LENS_NAMES = ["Operator", "Readout", "Boundary", "Invariant", "Transition", "State"]
FRUITS = [
    "Love", "Joy", "Peace", "Patience", "Kindness", "Goodness",
    "Faithfulness", "Gentleness", "Self-control",
]


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def occurrences(source: str, quote: str) -> list[tuple[int, int]]:
    if not quote:
        return []
    found = []
    cursor = 0
    while True:
        start = source.find(quote, cursor)
        if start < 0:
            return found
        found.append((start, start + len(quote)))
        cursor = start + len(quote)


def blank_fruit(value: dict | None = None) -> dict:
    value = copy.deepcopy(value or {})
    value.setdefault("score", None)
    for key in ("observed", "counterevidence", "direction", "quote"):
        value.setdefault(key, "")
    value.setdefault("origin", "Unknown")
    value.setdefault("cost", "")
    value.setdefault("source_uncertainty", "")
    value.setdefault("counterfeit_check", "")
    return value


def migrate(companion: dict) -> dict:
    if companion.get("version") == "orbits-integrated/0.2":
        return copy.deepcopy(companion)
    if companion.get("version") != "orbits-companion/0.1":
        raise ValueError(
            "Expected orbits-companion/0.1 or orbits-integrated/0.2; got "
            + repr(companion.get("version"))
        )

    source = companion.get("source_text", "")
    result = copy.deepcopy(companion)
    result["version"] = "orbits-companion/0.2"
    result["source_hash"] = sha256_text(source)
    result["spans"] = []
    result["unsupported_sections"] = []
    result["method_reviews"] = [
        {"method": method, "status": "Unrun", "finding": "", "reviewer": ""}
        for method in ("Python", "NLP", "AI")
    ]
    result["change_log"] = []
    result["decision_history"] = []
    result["recheck_queue"] = []

    span_uses: dict[str, int] = {}
    span_by_quote_occurrence: dict[tuple[str, int], str] = {}

    def span_for(quote: str) -> str:
        if not quote:
            return ""
        span_uses[quote] = span_uses.get(quote, 0) + 1
        locations = occurrences(source, quote)
        # Repeated analytical references reuse the available literal occurrence(s).
        # Only genuinely repeated source text creates a higher occurrence index.
        occurrence = ((span_uses[quote] - 1) % len(locations)) + 1 if locations else span_uses[quote]
        key = (quote, occurrence)
        if key in span_by_quote_occurrence:
            return span_by_quote_occurrence[key]
        start, end = locations[occurrence - 1] if occurrence <= len(locations) else (-1, -1)
        span_id = f"SPAN-{len(result['spans']) + 1:03d}"
        result["spans"].append({
            "span_id": span_id,
            "quote": quote,
            "occurrence": occurrence,
            "start": start,
            "end": end,
        })
        span_by_quote_occurrence[key] = span_id
        return span_id

    levels = result.get("levels", [])
    if len(levels) != 13:
        raise ValueError(f"Companion must carry exactly 13 levels; found {len(levels)}")
    for index, (level, expected_name) in enumerate(zip(levels, LEVELS), 1):
        if level.get("level") != expected_name:
            raise ValueError(f"Level {index} must be {expected_name!r}")
        level["level_id"] = f"L{index:02d}"
        level["depends_on"] = []
        level["review_status"] = "Proposed"
        level["independent_reverse"] = False
        level["recheck_status"] = "Pending"
        divergent = False
        for word_index, wording in enumerate(level.get("wording", []), 1):
            wording["revision_id"] = f"REV-L{index:02d}-W{word_index:02d}"
            wording["span_id"] = span_for(wording.get("original", ""))
            wording["affected_operator"] = "Unassigned"
            wording["scope"] = "Unrecorded"
            wording["status"] = "Proposed"
            wording["accepted_by"] = ""
            wording["accepted_reason"] = ""
            original_result = wording.get("original_result", "")
            revised_result = wording.get("revised_result", "")
            if wording.get("grade") in {"Broadened", "Changed", "Ambiguous"} or (
                original_result and revised_result and original_result != revised_result
            ):
                divergent = True
        if divergent:
            level["recheck_status"] = "Paused"
            result["recheck_queue"].append({
                "queue_id": f"QUEUE-L{index:02d}",
                "level_id": level["level_id"],
                "reason": "Wording readings diverge; pause this inference and recheck dependents.",
                "status": "Open",
            })

    for person_index, person in enumerate(result.get("people", []), 1):
        person["person_id"] = f"PERSON-{person_index:03d}"
        person["worldview"] = "Unrecorded"
        person["worldview_swap"] = "Unrun"
        person["observer_role"] = "Unrecorded"
        fruits = person.setdefault("fruits", {})
        for fruit in FRUITS:
            fruits[fruit] = blank_fruit(fruits.get(fruit))

    for argument_index, argument in enumerate(result.get("arguments", []), 1):
        argument["argument_id"] = f"ARG-{argument_index:03d}"
        argument["depends_on"] = []
        argument["review_status"] = "Proposed"
        argument["span_ids"] = []
        claim_and_data = argument.get("claim", "") + "\n" + argument.get("toulmin", {}).get("data", "")
        argument["span_ids"] = [
            span["span_id"] for span in result["spans"]
            if span["quote"] and span["quote"] in claim_and_data
        ]

    review = result.setdefault("review", {})
    for key in ("position", "unknowns", "next_test", "reviewer"):
        review.setdefault(key, "")
    for key in ("meaning", "reflection", "carry_line"):
        review.setdefault(key, "")

    return {"version": "orbits-integrated/0.2", "base_report": None, "companion": result}


def main() -> None:
    if len(sys.argv) not in (2, 3):
        raise SystemExit("Usage: py -3 migrate.py input.json [output.json]")
    source_path = Path(sys.argv[1])
    target_path = Path(sys.argv[2]) if len(sys.argv) == 3 else source_path.with_name(
        source_path.stem + ".integrated.json"
    )
    migrated = migrate(json.loads(source_path.read_text(encoding="utf-8")))
    target_path.write_text(json.dumps(migrated, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(target_path)


if __name__ == "__main__":
    main()
