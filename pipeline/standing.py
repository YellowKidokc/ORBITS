"""Compute Case standing separately from verification of truth."""

ELIGIBLE_SOURCES = {
    "Academic", "Firsthand/named", "Documentary testimony", "Christian journalism",
    "Critical/context", "Primary historical text", "Scripture", "Formal/mathematical",
}


def qualifies(grade):
    return bool(grade and grade.get("checkable") in ("yes", "partial")
                and grade.get("source_type") in ELIGIBLE_SOURCES)


def standing(case, grades, *, approved=(), verified_refutations=()):
    """Only citations supplied by a separate verifier can trigger Refuted."""
    support = case.get("support", [])
    tests = [t for t in case.get("tests", []) if t.get("kind") != "kill-condition"]
    good = [i for i, item in enumerate(support)
            if item.get("kind") in ("evidence", "testimony", "story", "scripture")
            and i in approved and qualifies(grades.get(i)) and grades[i]["checkable"] == "yes"]
    independent = len({(grades[i].get("independence_key") or "").strip().casefold()
                       for i in good} - {""})
    challenged = any(t.get("effect") in ("weakens", "refutes") for t in tests)
    if any(t.get("effect") == "refutes" and t.get("citation")
           and t["citation"] in verified_refutations for t in tests):
        return ("Contested" if good else "Refuted"), independent
    if good:
        if challenged:
            return "Supported, contested", independent
        return ("Supported, with limits" if tests else "Supported"), independent
    if any(item.get("kind") in ("argument", "proof") for item in support):
        return ("Argued, contested" if challenged else "Argued"), independent
    return ("Asserted (support unverified)" if support else "Asserted"), independent
