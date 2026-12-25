import json
from pathlib import Path
import sqlite3
import tempfile
from threading import Event
import time
import unittest
from unittest.mock import patch
from io import BytesIO
import engine as e


class ReviewTest(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.db=Path(tmp.name)/"data.sqlite"
        e.setup(self.db)

    def launch(self, **options):
        return e.start(self.db, "Test", e.SAMPLE["paper"], **options)

    def test_parallel_and_blind(self):
        at_first=Event()
        release=Event()
        packets=[]
        def peer(packet):
            packets.append(packet)
            at_first.set()
            release.wait(5)
            return dict(binding=packet["binding"], rows=[
                e.SAMPLE["rows"][q["step"]-1] for q in packet["questions"]])
        rid=self.launch(mode="live",provider=peer)
        self.assertTrue(at_first.wait(3))
        def poll(predicate):
            end=time.monotonic()+4
            while time.monotonic()<end:
                result=e.snapshot(self.db,rid)
                if predicate(result):
                    return result
                time.sleep(.025)
            self.fail("worker stalled")
        try:
            first=poll(lambda s: len(s["jobs"])==7)
            self.assertTrue(all(set(r["readers"])=={"Cues","Relations"} for r in first["rows"]))
            self.assertEqual(first["jobs"][0]["state"],"running")
        finally:
            release.set()
        result=poll(lambda s: s["jobs"][-1]["state"]=="complete")
        self.assertEqual([len(x["questions"]) for x in packets],[2]*6+[1])
        self.assertEqual(set(packets[0]),{"paper","outside_excerpts","questions","instructions","binding","allowed"})
        self.assertEqual([q["step"] for x in packets for q in x["questions"]],list(range(1,14)))
        self.assertEqual(result["rows"][0]["differences"],["paper"])
        self.assertEqual(result["rows"][3]["split"],["paper"])
        self.assertTrue(all(len(r["readers"])==3 for r in result["rows"]))

    def test_failure_isolated(self):
        def broken(packet):
            raise TimeoutError()
        rid=self.launch(mode="live",provider=broken,batch=3,background=False)
        s=e.snapshot(self.db,rid)
        self.assertEqual([j["state"] for j in s["jobs"]],["failed"]*5)
        self.assertTrue(all(len(r["readers"])==2 for r in s["rows"]))
        self.assertTrue(all(not r["differences"] for r in s["rows"]))

    def test_invalid_ai_and_duplicate(self):
        rid=self.launch(background=False)
        run=e.get_run(self.db,rid)
        def submit(**changes):
            rows=[dict(x) for x in e.SAMPLE["rows"]]
            rows[-1].update(changes)
            e.accept(self.db,run,range(1,14),dict(binding=run["digest"],rows=rows))
        for invalid in [dict(quote="absent from this text"),dict(step=1),dict(duty="Invent"),
                        dict(external="Resolved",reference="invented"),dict(external="Not applicable")]:
            with self.assertRaises(ValueError):
                submit(**invalid)
        self.assertTrue(all("AI" not in row["readers"] for row in e.snapshot(self.db,rid)["rows"]))
        with self.assertRaises(ValueError):
            e.accept(self.db,run,range(1,14),dict(binding="wrong",rows=e.SAMPLE["rows"]))
        submit()
        with self.assertRaises(sqlite3.IntegrityError):
            submit()

    def test_rulings(self):
        rid=self.launch(mode="example",background=False)
        for choice in ["Cues","AI","Defer","Own"]:
            e.rule(self.db,rid,1,"paper",choice,"Partial","Editor","review note")
        row=e.snapshot(self.db,rid)["rows"][0]
        self.assertEqual([x["value"] for x in row["rulings"]],["Partial","Conditional","Deferred","Partial"])
        with e.connect(self.db) as con:
            self.assertEqual(con.execute("SELECT count(*) FROM readings").fetchone()[0],39)
            self.assertEqual(con.execute("SELECT count(*) FROM readings WHERE external_score IS NOT NULL").fetchone()[0],0)

    def test_outside_match_and_argument(self):
        paper="Because light travels through glass, the beam reaches the sensor."
        rid=e.start(self.db,"T",paper,"Study 1. "+paper,background=False)
        s=e.snapshot(self.db,rid)
        self.assertEqual(s["links"][0]["premise"],"light travels through glass")
        self.assertEqual(s["rows"][5]["readers"]["Cues"]["external_score"],1)
        self.assertTrue(e.anchor("xx","x")["ambiguous"])
        self.assertEqual(e.argument_links("A. B."),[])

    @patch.dict("os.environ",{"DEEPSEEK_API_KEY":"test"})
    @patch("urllib.request.urlopen")
    def test_api_wire(self,send):
        send.return_value=BytesIO(json.dumps({"choices":[{"message":{"content":'{"rows":[]}'}}]}).encode())
        rid=self.launch(background=False)
        packet=e.prompt(e.get_run(self.db,rid),[1,2])
        self.assertEqual(e.live(packet),{"rows":[]})
        payload=json.loads(send.call_args.args[0].data)
        self.assertEqual(json.loads(payload["messages"][1]["content"])["paper"],e.SAMPLE["paper"])
        self.assertNotIn("readers",str(payload))
