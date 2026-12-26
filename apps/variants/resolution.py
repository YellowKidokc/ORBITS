"""Reviewer decisions describe scope and burden. They never update Case standing."""
from itertools import product
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent


def questions(*paths):
    """Load 13 ordered questions. The first file that exists is used."""
    path = next(p for p in paths if p.exists())
    levels = json.loads(path.read_text(encoding="utf8"))["levels"]
    if [level["order"] for level in levels] != list(range(1, 14)):
        raise ValueError("Expected 13 ordered levels in " + path.name)
    return [(level["label"], level["question"]) for level in levels]


# The locked SPINE file is the default. A standalone package may carry a copy beside this file.
RUNGS = questions(HERE.parent / "guided" / "spine.json", HERE / "spine.json")
# The earlier wording, for records that were answered against it.
EARLIER = questions(HERE / "questions-review.json")
assert [name for name, _ in RUNGS] == [name for name, _ in EARLIER]
PAPER = ["Unreviewed", "Resolved", "Partial", "Unresolved", "Not discussed", "Contested", "Conditional", "Outside scope"]
EXTERNAL = ["Unreviewed", "Resolved", "Partial", "Unresolved", "Contested", "Not applicable"]
DUTIES = ["Undecided", "Argue here", "Cite and apply", "Declare assumption", "Outside scope"]


def decision(paper, external, duty):
    """Return an editorial action, not a verdict on the proposition."""
    if duty == "Undecided":
        return "Set burden"
    if paper == "Unreviewed":
        return "Review paper"
    if duty == "Outside scope":
        return "Excluded" if paper == "Outside scope" else "Check scope"
    if paper == "Outside scope":
        return "Check omission"
    if duty == "Declare assumption":
        return "Conditional only" if paper == "Conditional" else "Limit conclusion"
    if paper == "Contested" or external == "Contested":
        return "Address challenge"
    if duty == "Cite and apply":
        if external == "Unreviewed":
            return "Check source"
        if external != "Resolved":
            return "Find support or narrow"
        return "Duty met" if paper == "Resolved" else "Cite and apply"
    if paper != "Resolved":
        return "Supply argument"
    return "Duty met"


def policy():
    return dict(rungs=RUNGS, paper=PAPER, external=EXTERNAL, duties=DUTIES,
                actions={"|".join(values): decision(*values)
                         for values in product(PAPER, EXTERNAL, DUTIES)})
