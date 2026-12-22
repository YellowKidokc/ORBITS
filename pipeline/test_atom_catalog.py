import json
import unittest

from atom_catalog import WEB_INDEX, candidates, catalog, classify_case


class AtomTests(unittest.TestCase):
    def test_generated_index(self):
        self.assertEqual(catalog(), json.loads(WEB_INDEX.read_text(encoding="utf8")))
        self.assertEqual(len(catalog()["senses"]), 66)
        self.assertEqual(catalog()["registry"]["count"], 2895)

    def test_exact_quote_offsets_and_context(self):
        text = "🌍 Scripture speaks of the Cross."
        hits = candidates(text)
        revelation, = [m for m in hits if m["atom_id"] == "tp:orbits/SENSE.R.revelation"]
        self.assertEqual(revelation["catalog_ids"], ["tp:orbits/CAT.R.V0105"])
        self.assertEqual(revelation["start"], 2)
        self.assertNotIn("Cross", [m["quote"] for m in hits])
        for hit in hits:
            self.assertEqual(hit["quote"], text[hit["start"]:hit["end"]])
            self.assertEqual(hit["status"], "REVIEW_REQUIRED")
        self.assertFalse(candidates("Field: [[WITNESSES/Example|Aquinas]]"))

    def test_overlapping_roles(self):
        case = {"claim_sentences":["one"], "support":[{"sentences":["one"]}],
                "tests":[{"sentences":["two"]}]}
        hits = classify_case(case, {"one":"Revelation", "two":"faith"})
        self.assertTrue(any(h["roles"] == ["claim","support.0"] for h in hits))
        self.assertTrue(any(h["roles"] == ["tests.0"] for h in hits))
        self.assertEqual(len([h for h in hits if h["sentence"] == "one"]), 2)
        self.assertEqual(classify_case(case, {}), [])
