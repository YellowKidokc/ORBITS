import unittest
from unittest.mock import patch
from io import BytesIO
import json
from atlas_review import independent_review

from atlas_review import analyze, bridge, packet, reconstruct, words, why


def example():
    return dict(independent=True, observations=["A lamp lights", "A bell sounds"],
                pool_complete=True, forbidden=["secret target"], candidates=[
                    dict(id="a", family="switch", covers=[1, 2], basis="circuit diagram")])


class ReviewTest(unittest.TestCase):
    def test_unicode_and_repeat(self):
        edits = words("🌙 a a b", "🌙 a a c")
        self.assertEqual([(e["text"], e["start"]) for e in edits], [("b", 6), ("c", 6)])
        self.assertEqual(words("same", "same"), [])

    def test_blinding(self):
        case = example()
        self.assertEqual(set(packet(case)), {"observations", "binding", "task"})
        case["observations"].append("Secret TARGET")
        self.assertIsNone(packet(case))
        self.assertEqual(reconstruct(case)["outcome"], "CONTAMINATED")
        self.assertEqual(reconstruct({})["outcome"], "UNFINISHED")

    def test_minimality(self):
        case = example()
        self.assertEqual(reconstruct(case)["outcome"], "UNIQUE")
        case["candidates"].append(dict(id="b", family="switch", covers=[1,2], basis="diagram"))
        self.assertEqual(reconstruct(case)["outcome"], "CLASS_LEVEL")
        case["candidates"][1]["family"] = "relay"
        self.assertEqual(reconstruct(case)["outcome"], "MULTIPLE")
        case["candidates"][0]["covers"] = [1]
        case["candidates"][1]["covers"] = [2]
        self.assertEqual(reconstruct(case)["minimal_sets"], [("a", "b")])
        case["candidates"].pop()
        self.assertEqual(reconstruct(case)["outcome"], "NONE")
        case["pool_complete"] = False
        self.assertEqual(reconstruct(case)["outcome"], "UNFINISHED")

    def test_peer_binding(self):
        case = example()
        peer = dict(binding=packet(case)["binding"], reviewer="fixture", outcome="MULTIPLE",
                    grounds=["a", "b"], rationale="other explanations exist")
        self.assertEqual(analyze(case, peer)["comparison"], "different category")
        case["observations"].append("Another observation")
        with self.assertRaises(ValueError):
            analyze(case, peer)

    @patch.dict("os.environ", {"DEEPSEEK_API_KEY": "fixture"})
    @patch("urllib.request.urlopen")
    def test_blind_request(self, send):
        response = dict(grounds=["one family"], outcome="CLASS_LEVEL", rationale="several members")
        send.return_value = BytesIO(json.dumps({"choices": [
            {"message": {"content": json.dumps(response)}}]}).encode())
        case = example()
        result = independent_review(case)
        messages = json.loads(send.call_args.args[0].data)["messages"]
        self.assertEqual(json.loads(messages[1]["content"]), case["observations"])
        self.assertNotIn("secret target", str(messages))
        self.assertNotIn("circuit diagram", str(messages))
        self.assertEqual(analyze(case, result)["comparison"], "different category")
        case["independent"] = False
        with self.assertRaises(ValueError):
            independent_review(case)
        send.assert_called_once()

    def test_ladders(self):
        self.assertIn("missing inverse", bridge({"level":"Isomorphism"})["failed"])
        self.assertEqual(bridge(dict(level="Grammar", cheap_label_swap=True))["status"], "failed")
        self.assertEqual(bridge(dict(level="Analogy"))["status"], "unfinished")
        item = dict(level="grounding", reason="God", license="theological ground",
                    non_circular_reviewed=True)
        self.assertTrue(why(item)["research_target"])
        item.update(reason="Proposed sustaining relation", role="sustains existence",
                    remaining="Does the proposed ground exist?")
        self.assertEqual(why(item)["status"], "WHY_CLOSED")
        for empty in ("God", "God Is", "Because God is.", "A0"):
            self.assertEqual(why({**item, "reason": empty})["status"], "WHY_UNFINISHED")
        item["break"] = "circularity"
        self.assertEqual(why(item)["status"], "WHY_BROKEN")
