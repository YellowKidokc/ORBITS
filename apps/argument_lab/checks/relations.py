"""Check B: look for linked components in a sentence or adjacent sentences."""
import re

# Left/right tests deliberately differ from the single-sentence cue detector.
PAIRS = [
    ("starting commitment and domain", r"standard|assum|principle|foundation", r"agent|system|world|domain|appl"),
    ("premise and consequence", r"assum|axiom|given|fixed", r"then|hence|therefore|implies|if "),
    ("term and defining predicate", r"\b\w+ (is|means|denotes|refers to) ", r"\b(a|the|an|any|when|where|moving)\b"),
    ("subject and scoped assertion", r"\b(all|each|every|some|no|for an?)\b", r"\b(is|are|has|can|must|produces|will)\b"),
    ("prerequisite and effect", r"\b(without|with it|if|requires|depends on)\b", r"\b(then|can|cannot|possible|will|must|requires)\b"),
    ("inference and connective", r"\b(if|since|given|because|from)\b", r"\b(then|therefore|thus|follows|implies|so)\b"),
    ("observation and locator", r"\d|observ|sample|case|data", r"\[\d+\]|doi:|https?://|table \d|figure \d|et al\."),
    ("grounds and warrant", r"data|study|result|observ|case|evidence", r"\b(since|because|so|hence|therefore|indicates)\b"),
    ("objection and response", r"although|objection|critic|counter|exception", r"yet|but|respond|however|resolve|unless"),
    ("rival and discriminator", r"another|alternative|either|competing|rival", r"predict|contrast|distinguish|differ|test"),
    ("two domains and comparison", r"for a |domain|model|human|map", r"for an |unlike|whereas|correspond|analog|compared"),
    ("transformation and preserved property", r"change|drift|transform|fork|variation", r"same|invariant|fixed|preserv|constant"),
    ("conclusion and qualifier", r"conclu|hence|suggest|implies|therefore|possible", r"may|only|within|possible|unless|under|limit"),
]


def examine(i, sentences):
    label, first, second = PAIRS[i]
    candidate = ""
    for n, line in enumerate(sentences):
        if not re.search(first, line, re.I):
            continue
        candidate = candidate or line
        for other in sentences[n:n+2]:
            if re.search(second, other, re.I):
                state = "Resolved" if i == 3 and line == other else "Partial"
                return state, line, f"Found {label} close together.", other
    if candidate:
        return "Unresolved", candidate, f"Could not pair {label}.", ""
    return "Unreviewed", "", f"No structural match for {label}.", ""


def duty(i, quote):
    if re.search(r"\b(assume|suppose|given that|provided that)\b", quote, re.I):
        return "Declare assumption"
    if i == 6 or re.search(r"\b(study|experiments|published|literature)\b", quote, re.I):
        return "Cite and apply"
    return "Argue here" if quote or i in (3, 12) else "Undecided"


def external(i, sentences, sources):
    # Explicit phrase correspondence, independent of topic classification of outside lines.
    _, left, right = PAIRS[i]
    for source in sources:
        words = re.findall(r"\w+", source.casefold())
        for n in range(len(words)-4):
            phrase = " ".join(words[n:n+5])
            for line in sentences:
                if re.search(left+"|"+right, line, re.I) and phrase in " ".join(re.findall(r"\w+",line.casefold())):
                    return "Partial", source
    return "Unreviewed", ""
