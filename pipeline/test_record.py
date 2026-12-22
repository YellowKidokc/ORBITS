"""Exercise the command-line pipeline without real papers or network access."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

HERE = Path(__file__).resolve().parent


class RecordTest(unittest.TestCase):
    def test_record(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            raw = b"# Example\r\n## Q01 Evidence\r\n1. One claim. Another claim.\r\n"
            (root / "paper.md").write_bytes(raw)
            subprocess.run([sys.executable, HERE / "step1_anchor.py", "paper.md", "TEST"],
                           cwd=root, check=True)
            out = root / "out"
            cases = [{"id":"C1", "claim":"One claim", "support":[{"kind":"proof"}]}]
            data = {"Q01":{"cases":cases, "connections":[{"from":"C1","to":"C2","type":"Challenges"}]}}
            cases.append({"id":"C2","claim":"Another claim"})
            (out / "TEST_deepseek.json").write_text(json.dumps(data))
            cmd = [sys.executable, HERE / "step3_board.py", "TEST"]
            subprocess.run(cmd, cwd=root, check=True)
            record = json.loads((out / "TEST.orbits.json").read_text())
            self.assertEqual(record["source"]["text"].encode(), raw)
            self.assertEqual(record["reference_points"]["sha256"], hashlib.sha256(raw).hexdigest())
            self.assertEqual(record["anchors"][1], dict(line=3,w=2,word="One",prev="1",next="claim"))
            self.assertEqual(record["rows"][-1]["from"], [3,4])
            self.assertEqual(record["cases"][0]["standing"],"Argued")
            self.assertEqual(record["links"][0]["to"],"Q01.C2")
            self.assertEqual(record["links"][0]["status"],"proposed")
            self.assertNotIn(tmp, json.dumps(record))
            next((root / "locked").glob("*.md")).write_text("changed")
            failed = subprocess.run(cmd, cwd=root, capture_output=True)
            self.assertNotEqual(failed.returncode,0)
            self.assertIn(b"Locked source changed",failed.stderr)


if __name__ == "__main__":
    unittest.main()
