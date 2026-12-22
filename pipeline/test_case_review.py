import unittest

from case_review import assess, grade_index, impact_index, review_index, review_rows
from review_run import audit


class ReviewTest(unittest.TestCase):
    def setUp(self):
        self.case = dict(id="A",claim="A first cause lies outside time.",claim_sentences=["s1"],
                         support=[dict(kind="argument",sentences=["s1"]),
                                  dict(kind="testimony",sentences=["s2"],role="Direct")],
                         tests=[dict(kind="objection",effect="weakens")])
        self.spans = {"s1":"A first cause lies outside time.",
                      "s2":"Reason cannot establish a temporal beginning."}
        self.grade = dict(case="A #1",support_index=1,checkable="yes",
                          source_type="Primary historical text",independence_key="Account")
        self.grades = grade_index([self.grade])["A"]

    def check_case(self, reviews=None, revision="one"):
        return assess("D.A",self.case,self.grades,self.spans,revision,reviews or {},{})

    def review(self,role):
        item = list(review_rows("D.A",self.case,self.check_case()))[1]
        item.update(role=role,date="2026-01-01",reviewer="Reader",citation="Source §2",
                    reason="The source explicitly reports this limit.")
        return review_index([item])

    def test_checkable_caveat_is_not_evidence_of_a_cause(self):
        self.case["support"][1]["reviewer"] = "model"
        for reviews in (None,self.review("Limit"),self.review("Attribution")):
            self.assertEqual(self.check_case(reviews)["standing"],"Argued, contested")

    def test_narrow_attribution_survives_until_claim_or_text_changes(self):
        self.case.update(claim="The source limits what reason can establish.",
                         claim_sentences=["s2"],tests=[])
        reviews = self.review("Direct")
        self.assertEqual(self.check_case(reviews)["standing"],"Supported")
        self.assertEqual(self.check_case(reviews)["evaluation"],"not_checked")
        self.assertEqual(self.check_case(reviews,"two")["source_keys"],0)
        self.case["claim"] = "Therefore the cause is personal."
        self.assertEqual(self.check_case(reviews)["source_keys"],0)

    def test_mismatched_review(self):
        reviews = self.review("Direct")
        next(iter(reviews.values()))["claim"] = "Different claim"
        with self.assertRaises(ValueError):
            self.check_case(reviews)

    def test_partial_missing_and_duplicate(self):
        self.grade["checkable"]="partial"
        self.assertEqual(self.check_case(self.review("Direct"))["source_keys"],0)
        self.grade["checkable"]="yes"
        self.grades = grade_index([self.grade,self.grade])["A"]
        self.assertEqual(self.check_case(self.review("Direct"))["source_keys"],0)
        self.grades = {1:self.grade}
        self.spans.pop("s2")
        self.assertEqual(self.check_case(self.review("Direct"))["source_keys"],0)

    def test_corrections_do_not_transfer_standing(self):
        links = [{"from":"A","to":"B","type":"Supports"},
                 {"from":"B","to":"A","type":"supports"}]
        cross = [{"from":"X.C","to":"D.B","type":"depends-on"},
                 {"from":"D.A","to":"X.D","type":"corresponds-to"}]
        group = dict(connections=links,sents=[dict(id=k,text=v) for k,v in self.spans.items()],
                     cases=[self.case],grades=[self.grade])
        _, _, result, _ = next(audit({"D":group,"_cross":cross},{}))
        self.assertTrue(result["cycle"])
        self.assertEqual(result["downstream"],["D.B","X.C"])
        self.assertEqual(result["standing"],"Argued, contested")
        self.assertFalse(impact_index([cross[1]]))


if __name__ == "__main__":
    unittest.main()
