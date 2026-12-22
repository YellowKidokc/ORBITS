import hashlib
import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

from case_review import impact_index, loop_trace
from jev_review import MODEL, request_body, ask, plan, run


def sample():
    case = dict(id="A",claim="Time has a first instant.", standing="Supported",
                support=[dict(sentences=["a"],label="hidden framing"),
                         dict(sentences=["a"])],
                tests=[dict(sentences=["b"],kind="kill-condition")])
    return {"D":dict(cases=[case],sents=[dict(id="a",text="Time has a boundary."),
                                         dict(id="b",text="Suppose there were an earlier instant.")],
                     grades=[dict(case="A",support_index=i,independence_key="Same source")
                             for i in range(2)])}


class JevTest(unittest.TestCase):
    def test_blind_first_then_together(self):
        jobs = list(plan(sample()))
        self.assertEqual(jobs[0][2],dict(claim="Time has a first instant.",
                                        passages=["Time has a boundary."]))
        self.assertTrue(jobs[2][2]["hypothetical"])
        self.assertEqual(jobs[3][1],"whole")
        items = jobs[3][2]["items"]
        self.assertEqual([i["proposed_origin"] for i in items[:2]],[1,1])
        self.assertNotIn("hidden framing",json.dumps(jobs))
        self.assertNotIn("Supported",json.dumps(jobs))

    def test_cap_cache_and_no_mutation(self):
        data = sample()
        original = json.dumps(data)
        with tempfile.TemporaryDirectory() as tmp, redirect_stdout(io.StringIO()), \
                patch("jev_review.ask",side_effect=lambda body:dict(answer="YES")) as mock:
            folder = Path(tmp)
            counts = run(plan(data),folder)
            self.assertEqual(counts["planned"],3)
            mock.assert_not_called()
            run(plan(data),folder,limit=1)
            self.assertEqual(mock.call_count,1)
            run(plan(data),folder,limit=5)
            self.assertEqual(mock.call_count,3)
            self.assertEqual(json.dumps(data),original)
            for file in folder.glob("*.json"):
                self.assertEqual(json.loads(file.read_text())["status"],"proposed")

    def test_decisions(self):
        body = request_body("whole", {"claim":"Example"})
        reply = dict(model=MODEL+"-20261216", answers={"support":dict(
            type="choice", choice="UNKNOWN", probabilities={"UNKNOWN":0.9})})
        with patch.dict("os.environ",OPENROUTER_API_KEY="test"), \
                patch("urllib.request.urlopen") as post:
            post.return_value = io.BytesIO(json.dumps(reply).encode())
            self.assertEqual(ask(body)["answer"], "UNKNOWN")
            self.assertEqual(post.call_args.args[0].full_url,"https://openrouter.ai/api/v1/decisions")
            reply["truncated"] = True
            post.return_value = io.BytesIO(json.dumps(reply).encode())
            with self.assertRaises(ValueError):
                ask(body)

    def test_invalid_response(self):
        reply = dict(choices=[dict(finish_reason="stop",message=dict(content="8/10"))])
        with patch.dict("os.environ",OPENROUTER_API_KEY="test"), \
                patch("urllib.request.urlopen",return_value=io.BytesIO(json.dumps(reply).encode())):
            with self.assertRaises(ValueError):
                ask({})

    def test_studio_proposed_test_is_not_a_witness(self):
        record = {"schema":"orbits.record.v1","source":{"text":"An observation."},
                  "reference_points":{"sha256":hashlib.sha256(b"An observation.").hexdigest()},
                  "cases":[dict(id="C",claim="A claim",support=[dict(quote="An observation.")],
                                tests=[dict(kind="kill-condition",label="Proposed test")])],
                  "grades":[],"links":[],"rows":[]}
        jobs = list(plan(record))
        self.assertEqual(len(jobs),2)
        self.assertTrue(jobs[-1][-1])
        self.assertTrue(jobs[-1][2]["items"][1]["hypothetical"])
        record["source"]["text"]="Altered"
        with self.assertRaises(ValueError):
            list(plan(record))

    def test_missing_source(self):
        data=sample()
        data["D"]["sents"].pop()
        jobs=list(plan(data))
        self.assertFalse(jobs[-1][-1])
        self.assertFalse(jobs[-2][-1])

    def test_loop_direction_and_challenge(self):
        links=[{"from":"A","to":"B","type":"Supports","why":"one"},
               {"from":"C","to":"B","type":"Depends on","why":"two"},
               {"from":"C","to":"A","type":"Challenges","why":"three"}]
        self.assertFalse(loop_trace(impact_index(links),"A"))
        links[2]["type"]="Supports"
        steps=loop_trace(impact_index(links),"A")
        self.assertEqual([s["source"] for s in steps],["A","B","C"])
        self.assertEqual(steps[1]["proposals"][0]["why"],"two")


if __name__ == "__main__":
    unittest.main()
