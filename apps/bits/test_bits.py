"""The spine stays fixed and every bit fits it."""
import copy
import json
import unittest
import bits


class BitTests(unittest.TestCase):
    def test_three_sets_keep_their_wording(self):
        found = {b["id"]: b for b in bits.load()}
        for name, path in (("spine-default", "guided/spine.json"), ("review-questions", "variants/questions-review.json")):
            rows = json.loads((bits.APPS / path).read_text(encoding="utf8"))["levels"]
            self.assertEqual(bits.pairs(found[name]), [(x["label"], x["question"]) for x in rows])
        rows = json.loads((bits.APPS / "guided/template.json").read_text(encoding="utf8"))["companion"]["levels"]
        self.assertEqual([x["questions"] for x in found["kimi-report"]["levels"]], [x["questions"] for x in rows])

    def test_spine_cannot_be_changed(self):
        good = {k: v for k, v in bits.load()[0].items() if k != "digest"}
        bits.check(good)
        for change in (lambda b: b["levels"].pop(), lambda b: b["levels"].reverse(),
                       lambda b: b["levels"][0].update(label="Ground"), lambda b: b["levels"][4].update(questions=[]),
                       lambda b: b.update(kind="method", method="guess"), lambda b: b["levels"].append(b["levels"][0])):
            bad = copy.deepcopy(good)
            change(bad)
            with self.assertRaises(ValueError):
                bits.check(bad)

    def test_digest_follows_questions(self):
        a = bits.load()[0]
        b = copy.deepcopy(a)
        b["name"] = "Another name"
        self.assertEqual(bits.digest(a), bits.digest(b))
        b["levels"][0]["questions"][0] += "?"
        self.assertNotEqual(bits.digest(a), bits.digest(b))


if __name__ == "__main__":
    unittest.main()
