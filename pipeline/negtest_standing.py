"""Run with python3 pipeline/negtest_standing.py, no private data required."""
import unittest
from standing import standing

GRADE = {0: {"source_type":"Academic","checkable":"yes","independence_key":"letter"}}


class StandingTests(unittest.TestCase):
    def test_fake_receipt(self):
        case = {"support":[{"kind":"proof","label":"No receipt exists"}]}
        self.assertEqual(standing(case,GRADE,approved={0})[0],"Argued")

    def test_rumor(self):
        case = {"support":[{"kind":"evidence","label":"Unverified rumor"}]}
        for source in ("Ministry/secondhand","Discovery only","unknown",""):
            grade = {0: {"source_type":source,"checkable":"yes"}}
            self.assertEqual(standing(case,grade,approved={0})[0],"Asserted (support unverified)")

    def test_removed_grades(self):
        case = {"support":[{"kind":"evidence","label":"Letter"}]}
        self.assertEqual(standing(case,GRADE,approved={0}),("Supported",1))
        self.assertEqual(standing(case,{},approved={0}),("Asserted (support unverified)",0))

    def test_kill_condition(self):
        case = {"tests":[{"kind":"kill-condition","effect":"refutes"}]}
        self.assertEqual(standing(case,{}),("Asserted",0))

    def test_model_verdict(self):
        self.assertNotEqual(standing({"tests":[{"effect":"refutes","verified_by_human":True,"citation":"made up"}]}, {})[0],"Refuted")


if __name__ == "__main__":
    unittest.main()
