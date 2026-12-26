"""Check A: explicit rhetorical markers in individual sentences.

The engine reports these as "Marker found" or "No marker". They never settle a level.
"""
import re

# A direct statement can establish a definition or the presence of an assertion.
# All other positive hits require interpretation.
CUES = [
    r"foundat|starting point|grounded|basic commitment|fixed standard|first principle",
    r"axiom|postulat|assum|granted|premise|self.evident",
    r"defin|refers to|means |by .+ we mean| is (?:a |the |moving )",
    r"we (claim|argue|propose|show)|hypothes|thesis|\b(every|all|never)\b",
    r"requir|depend|only if|relies|necessary|hinge|prerequisite",
    r"therefore|thus|it follows|derive|because|consequently|implies",
    r"observ|measur|experiment|dataset|\[\d+\]|\b(?:19|20)\d\d\b|evidence",
    r"warrant|support|indicat|suggest|based on|because|explains",
    r"however|except|objection|fail|challenge|counterexample|drift|rebut",
    r"alternativ|rival|competing|instead|another explanation|versus",
    r"analog|isomorph|interpret|across|correspond|mapping|compared",
    r"invariant|consisten|coheren|robust|unchanged|same standard",
    r"conclud|limitation|in summary|suggest|tentativ|possible|in conclusion",
]


def examine(i, sentences):
    hits = [s for s in sentences if re.search(CUES[i], s, re.I)]
    if not hits:
        return "Not discussed", "", "No explicit marker detected. Implicit reasoning may be present."
    q = hits[0]
    status = "Partial"
    if i in (0, 1) and re.search(r"assum|postulat|granted", q, re.I):
        status = "Conditional"
    if i in (2, 3) and re.search(r"we define|we claim|we propose|by .+ we mean", q, re.I):
        status = "Resolved"
    if re.search(r"\b(unresolved|unexplained|unknown|cannot establish)\b", q, re.I):
        status = "Unresolved"
    return status, q, f"{len(hits)} sentences contain an explicit marker. Check the first match in context."


def duty(i, quote):
    if i in (0, 1) and re.search(r"assum|granted|fixed standard", quote, re.I):
        return "Declare assumption"
    if i == 6 or re.search(r"\[\d+\]|according to|et al\.", quote, re.I):
        return "Cite and apply"
    return "Argue here" if quote or i in (3, 5, 7, 11, 12) else "Undecided"


def external(i, sentences, sources):
    for source in sources:
        if re.search(CUES[i], source, re.I):
            terms = set(re.findall(r"\w{5,}", source.casefold()))
            if any(len(terms.intersection(re.findall(r"\w{5,}", s.casefold()))) >= 2
                   for s in sentences if re.search(CUES[i], s, re.I)):
                return "Partial", source
    return "Unreviewed", ""
