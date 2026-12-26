#!/usr/bin/env python3
"""Validate and render one offline ORBITS integrated report.

Usage: py -3 render.py case.json
The output case.html is replaced. Companion/0.1 input is migrated in memory;
the input JSON is never edited.
"""
from __future__ import annotations

import copy
import json
import sys
from pathlib import Path

from migrate import LEVELS, migrate, occurrences, sha256_text

try:
    import jsonschema
except ImportError as exc:  # pragma: no cover - environment guidance
    raise SystemExit("Install the validator first: py -3 -m pip install jsonschema") from exc

ROOT = Path(__file__).resolve().parent
SCHEMA = json.loads((ROOT / "schema.json").read_text(encoding="utf-8"))
VALIDATOR = jsonschema.Draft202012Validator(SCHEMA)


class JoinMismatch(ValueError):
    """A companion may not join a different base run or source hash."""


def validate_report(report: dict) -> None:
    errors = sorted(VALIDATOR.iter_errors(report), key=lambda error: list(error.path))
    if errors:
        location = " / ".join(str(part) for part in errors[0].path) or "root"
        raise ValueError(f"Schema validation failed at {location}: {errors[0].message}")

    companion = report["companion"]
    source = companion["source_text"]
    actual_hash = sha256_text(source)
    if companion["source_hash"] != actual_hash:
        raise ValueError("Source hash mismatch; the immutable source or hash changed.")

    base_id = companion["base_run_id"]
    base = report["base_report"]
    if not base_id:
        if base is not None:
            raise JoinMismatch("Standalone companion has an empty base_run_id but carries a base report.")
    else:
        if base is None:
            raise JoinMismatch("Base join blocked: base_run_id is present but no base report was supplied.")
        if base["run_id"] != base_id:
            raise JoinMismatch("Base join blocked: run IDs do not match.")
        if base["source_hash"] != actual_hash:
            raise JoinMismatch("Base join blocked: verified source hashes do not match.")

    if [level["level"] for level in companion["levels"]] != LEVELS:
        raise ValueError("The 13 native level headings are missing or out of order.")
    level_ids = [level["level_id"] for level in companion["levels"]]
    if len(level_ids) != len(set(level_ids)):
        raise ValueError("Level IDs must be stable and unique.")

    spans = {span["span_id"]: span for span in companion["spans"]}
    if len(spans) != len(companion["spans"]):
        raise ValueError("Span IDs must be stable and unique.")
    for span in spans.values():
        locations = occurrences(source, span["quote"])
        occurrence = span["occurrence"]
        if occurrence > len(locations):
            raise ValueError(
                f"Literal excerpt validation failed for {span['span_id']}, occurrence {occurrence}: "
                + repr(span["quote"])
            )
        start, end = locations[occurrence - 1]
        if (span["start"], span["end"]) != (start, end):
            raise ValueError(f"Span offsets changed for {span['span_id']}; migrate the record again.")

    for level in companion["levels"]:
        for wording in level["wording"]:
            original = wording["original"]
            span_id = wording["span_id"]
            if not original:
                if span_id:
                    raise ValueError(f"Blank original text may not claim {span_id}.")
                continue
            span = spans.get(span_id)
            if span is None or span["quote"] != original:
                raise ValueError(f"{wording['revision_id']} does not resolve to its literal source span.")
            if wording["status"] == "Accepted" and (
                not wording["accepted_by"] or not wording["accepted_reason"]
            ):
                raise ValueError(
                    f"{wording['revision_id']} is accepted without naming who accepted it and why."
                )
            if wording["grade"] == "N/A" and not wording["reason"]:
                raise ValueError(f"{wording['revision_id']} uses N/A without a reason.")


def missing_warrants(report: dict) -> list[str]:
    """Report unsupported slots instead of filling them by assumption."""
    companion = report["companion"]
    missing = []
    for level in companion["levels"]:
        if not level["answer"].strip():
            missing.append(f"{level['level_id']} {level['level']}: answer unsupported")
    for argument in companion["arguments"]:
        if not argument["toulmin"]["warrant"].strip():
            missing.append(f"{argument['argument_id']}: Toulmin warrant missing")
    return missing


def normalized_input(data: dict) -> dict:
    if data.get("version") == "orbits-companion/0.1":
        return migrate(data)
    return copy.deepcopy(data)


def render_html(report: dict) -> str:
    validate_report(report)
    shell = (ROOT / "shell.html").read_text(encoding="utf-8")
    payload = json.dumps(report, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return shell.replace("__ORBITS_PAYLOAD__", payload)


def render_file(input_path: Path, output_path: Path | None = None) -> Path:
    data = json.loads(input_path.read_text(encoding="utf-8"))
    report = normalized_input(data)
    output_path = output_path or input_path.with_suffix(".html")
    output_path.write_text(render_html(report), encoding="utf-8")
    return output_path


def main() -> None:
    if len(sys.argv) not in (2, 3):
        raise SystemExit("Usage: py -3 render.py case.json [case.html]")
    output = render_file(Path(sys.argv[1]), Path(sys.argv[2]) if len(sys.argv) == 3 else None)
    print(output)


if __name__ == "__main__":
    main()
