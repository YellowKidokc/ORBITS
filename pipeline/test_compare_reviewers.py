from contextlib import redirect_stdout
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from compare_reviewers import comparison, report
from jev_review import plan, run
from test_jev_review import sample


class ComparisonTest(unittest.TestCase):
    def test_blind_matching_and_separate_caches(self):
        data = sample()
        peer = "deepseek/test"
        with tempfile.TemporaryDirectory() as tmp, redirect_stdout(io.StringIO()), \
                patch("jev_review.ask", return_value={"answer": "YES"}) as ask:
            folder = Path(tmp)
            run(plan(data), folder, 3)
            self.assertEqual(report(data, folder, peer)[-1]["comparison"], "pending")
            ask.return_value = {"answer":"NO"}
            run(plan(data), folder, 3, peer)
            rows = report(data, folder, peer)
            self.assertEqual(ask.call_count, 6)
            jev = ask.call_args_list[0].args[0]
            chat = ask.call_args_list[3].args[0]["messages"][0]["content"]
            self.assertEqual(chat, jev["questions"]["support"]["instructions"] +
                             "\n" + json.dumps(jev["state"], ensure_ascii=False))
            self.assertTrue(rows[1]["repeated"])
            self.assertEqual(rows[-1]["comparison"], "disagree")
            self.assertEqual(rows[-1]["archived_standing"], "Supported")
            data["D"]["sents"][0]["text"] = "Different passage"
            self.assertEqual(report(data, folder, peer)[-1]["comparison"], "pending")

    def test_abstentions(self):
        self.assertEqual(comparison("UNKNOWN","UNKNOWN"), "both uncertain")
        self.assertEqual(comparison("UNKNOWN","NO"), "one uncertain")
        self.assertEqual(comparison("NO","NO"), "agree")
        self.assertEqual(comparison("YES",""), "pending")
