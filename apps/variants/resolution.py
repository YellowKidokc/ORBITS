"""Reviewer decisions describe scope and burden. They never update Case standing."""
from itertools import product

RUNGS = [
    ("Foundation", "Which starting commitments does this conclusion require?"),
    ("Axiom", "Which premises are granted, and which does the paper claim to establish?"),
    ("Definition", "Do the cited result and the paper use the same definitions and boundaries?"),
    ("Proposition", "What exactly is asserted, for which population or domain?"),
    ("Dependency", "Which earlier results would change this conclusion if withdrawn?"),
    ("Derivation", "Does each inference follow under the stated assumptions?"),
    ("Evidence", "Can the observation be traced to a source that supports this use?"),
    ("Support", "What warrant connects this evidence to the claim, and what backs it?"),
    ("Challenge", "Which objections could defeat a premise, warrant or conclusion?"),
    ("Alternative", "Can a rival account explain the same observation?"),
    ("Interpretation", "Does the cited relation survive the move into this domain?"),
    ("ORBITS check", "Do the individually reviewed parts fit together without a shift in meaning?"),
    ("Assessment", "Does the conclusion stay within the evidence and the stated standard?"),
]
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
