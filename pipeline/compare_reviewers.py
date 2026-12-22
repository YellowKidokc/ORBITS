"""Compare two blinded reviews of the same passages using the OpenRouter cache."""
import argparse
import csv
import json
import os
from collections import Counter
from pathlib import Path

from jev_review import MODEL, cases, fingerprint, load, plan, request_body, run


def cached(folder, part, packet, model):
    binding = fingerprint(request_body(part, packet, model))
    path = folder / (binding + ".json")
    if not path.exists():
        return ""
    result = json.loads(path.read_text(encoding="utf8"))
    if result.get("binding") != binding or result.get("answer") not in {"YES", "NO", "UNKNOWN"}:
        raise ValueError(f"Invalid cached review {binding[:12]}")
    return result["answer"]


def comparison(a, b):
    if not a or not b:
        return "pending"
    if a == b == "UNKNOWN":
        return "both uncertain"
    if "UNKNOWN" in (a, b):
        return "one uncertain"
    return "agree" if a == b else "disagree"


def report(data, folder, peer):
    archived = {key: case.get("standing", "") for key, case, *_ in cases(data)}
    seen = set()
    rows = []
    for key, part, packet, located in plan(data):
        answers = [cached(folder, part, packet, model) if located else ""
                   for model in (MODEL, peer)]
        binding = fingerprint(request_body(part, packet))
        rows.append(dict(case_id=key, part=part, archived_standing=archived[key],
                         jev=answers[0], deepseek=answers[1], deepseek_model=peer,
                         comparison=comparison(*answers) if located else "missing evidence",
                         repeated=located and binding in seen))
        if located:
            seen.add(binding)
    return rows


def save_report(rows, folder):
    for filename, records in (("cases.csv", [r for r in rows if r["part"] == "whole"]),
                              ("items.csv", [r for r in rows if r["part"] != "whole"])):
        with (folder / filename).open("w", encoding="utf-8-sig", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=rows[0].keys())
            writer.writeheader()
            for row in records:
                writer.writerow({k: "'" + v if isinstance(v, str) and v.lstrip().startswith(
                    ("=", "+", "-", "@")) else v for k, v in row.items()})
        print(filename, len(records), dict(Counter(r["comparison"] for r in records)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("--peer", required=True, help="OpenRouter DeepSeek chat model ID")
    parser.add_argument("--output", type=Path, default=Path("out/jev"))
    parser.add_argument("--live", action="store_true")
    parser.add_argument("--max-calls", type=int, default=2, help="Total new calls across both models")
    parser.add_argument("--whole-only", action="store_true")
    args = parser.parse_args()
    if not args.peer.startswith("deepseek/") or not args.peer.split("/",1)[1].strip():
        parser.error("Select a DeepSeek model from the OpenRouter catalog")
    if args.live and (args.max_calls < 1 or not os.getenv("OPENROUTER_API_KEY","").strip()):
        parser.error("Live comparisons need OPENROUTER_API_KEY and a positive call cap")
    data = load(args.input)
    jobs = [job for job in plan(data) if not args.whole_only or job[1] == "whole"]
    if not jobs:
        parser.error("No matching review items")
    args.output.mkdir(parents=True, exist_ok=True)
    remaining = args.max_calls if args.live else 0
    requests = Counter()
    try:
        for job in jobs:
            for model in (MODEL, args.peer):
                counts = run([job], args.output, remaining, model)
                remaining -= counts["requested"]
                requests[model] += counts["requested"]
                if args.live and not remaining:
                    return
    finally:
        save_report(report(data, args.output, args.peer), args.output)
        print("New completed requests", dict(requests))


if __name__ == "__main__":
    main()
