"""Sentence splitter that protects abbreviations and initials (c., et al., St., A.)."""
import re

ABBR = re.compile(r"\b(c|ca|cf|al|vs|St|Dr|Mr|Mrs|Fr|Rev|vol|pp|eds?|e\.g|i\.e|[A-Z])\.(?=\s)")
SPLIT = re.compile(r"(?<=[.!?])\s+(?=[A-Z\"“(])")
HOLD = "․"  # one-dot leader, stands in for a protected period


def split_sentences(line):
    safe = ABBR.sub(lambda m: m.group(0)[:-1] + HOLD, line.strip())
    return [x.replace(HOLD, ".") for x in SPLIT.split(safe)]


if __name__ == "__main__":
    for t in ["Emperor Julian, Letter 22 (c. AD 362-363), to Arsacius: a hostile emperor concedes it.",
              "Wilt, Exline et al. (2016): a theodicy is linked to well-being.",
              "The logical problem is largely answered. The evidential problem is not."]:
        print(split_sentences(t))
