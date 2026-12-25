import unittest

from sevenq import attach, evidence, forward, reverse, FORWARD, REVERSE


class SevenQTest(unittest.TestCase):
    def test_posture_separate(self):
        self.assertEqual(forward({6: True})["completed"], 0)
        self.assertIsNone(forward({6: True})["workbook_T"])
        self.assertFalse(reverse({7: False})["posture"])
        self.assertEqual(list(REVERSE), list(reversed(FORWARD)))

    def test_live_formula_does_not_imply_completion(self):
        fields = {65: "alive", 67: True, 37: "tier_1", 41: "replicated",
                  36: "mathematical", 28: "precise", 48: "axiom",
                  49: "survive_independently", 55: "p", 56: "untested",
                  22: "ISO-confirmed"}
        result = forward(fields)
        self.assertAlmostEqual(result["workbook_T"], 5.75/6)
        self.assertEqual(result["raw_logic"], 1.2)
        self.assertFalse(result["ready_for_review"])
        self.assertEqual(forward({**fields, 65: "dead"})["scores"]["S"], 0)
        self.assertEqual(forward({**fields, 67: False})["scores"]["S"], .6)

    def test_reverse_diagnostic(self):
        fields = {n: "answer" for _, rows in REVERSE.values() for n in rows}
        result = reverse({**fields, 7: True, 55: .5, 42: .3, 72: 1})
        self.assertTrue(result["ready_for_review"])
        self.assertAlmostEqual(result["workbook_reverse_T"], 3.8/7)
        self.assertIsNone(reverse({})["workbook_reverse_T"])

    def test_channels(self):
        inputs = {21: "replicated (0.8)", 22: 1, 23: 1, 27: 0, 28: 0, 29: 0,
                  33: 1, 34: 1, 35: 1, 36: 1}
        self.assertAlmostEqual(evidence(inputs)["E_final"], .46)
        self.assertIsNone(evidence({**inputs, 21: None})["E_final"])
        with self.assertRaises(ValueError):
            evidence({**inputs, 21: 2})

    def test_append_without_regrading(self):
        record = dict(schema="orbits.record.v1", cases=[dict(id="Q1.C1", standing="Argued")])
        report = dict(sha256="a")
        result = attach(record, "Q1.C1", report)
        self.assertEqual(result["cases"], record["cases"])
        self.assertNotIn("sevenq_reviews", record)
        self.assertEqual(attach(result, "Q1.C1", report), result)
        self.assertEqual(len(attach(result, "Q1.C1", dict(sha256="b"))["sevenq_reviews"]), 2)
        with self.assertRaises(ValueError):
            attach(record, "missing", report)
