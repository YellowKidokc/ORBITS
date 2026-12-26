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
        self.assertEqual([q["question"] for x in packets for q in x["questions"]],[q for _,q in e.RUNGS])
        for row in result["rows"]:
            for name in e.PYTHON:
                self.assertIn(row["readers"][name]["paper"],(e.FOUND,e.ABSENT))
                self.assertIsNone(row["readers"][name]["paper_score"])
        self.assertTrue(all(len(r["readers"])==3 for r in result["rows"]))

    def test_question_set(self):
        seen=[]
        def peer(packet):
            seen.extend(q["question"] for q in packet["questions"])
            return dict(binding=packet["binding"],rows=[e.SAMPLE["rows"][q["step"]-1] for q in packet["questions"]])
        rid=self.launch(mode="live",provider=peer,background=False,bit="kimi-report")
        bit=next(b for b in e.question_sets() if b["id"]=="kimi-report")
        self.assertEqual(seen,[" ".join(x["questions"]) for x in bit["levels"]])
        snap=e.snapshot(self.db,rid)
        self.assertEqual(snap["run"]["bit"]["digest"],bit["digest"])
        self.assertEqual([r["name"] for r in snap["rows"]],[n for n,_ in e.RUNGS])
        for name in ("missing","word-by-word"):
            with self.assertRaises(ValueError):
                self.launch(bit=name,background=False)
        # A database from before this column existed learns the set from the wording.
        with e.connect(self.db) as con:
            con.execute("ALTER TABLE runs DROP COLUMN bit")
        e.setup(self.db)
        self.assertEqual(e.snapshot(self.db,rid)["run"]["bit"]["id"],"kimi-report")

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
        with self.assertRaisesRegex(ValueError,"not a finding"):
            e.rule(self.db,rid,1,"paper","Cues","","Editor","review note")
        e.rule(self.db,rid,1,"duty","Cues","","Editor","review note")
        for choice in ["AI","Defer","Own"]:
            e.rule(self.db,rid,1,"paper",choice,"Partial","Editor","review note")
        row=e.snapshot(self.db,rid)["rows"][0]
        self.assertEqual([x["value"] for x in row["rulings"] if x["axis"]=="paper"],["Conditional","Deferred","Partial"])
        with e.connect(self.db) as con:
            self.assertEqual(con.execute("SELECT count(*) FROM readings").fetchone()[0],39)
            self.assertEqual(con.execute("SELECT count(*) FROM readings WHERE external_score IS NOT NULL").fetchone()[0],0)

    def test_outside_match_and_argument(self):
        paper="Because light travels through glass, the beam reaches the sensor."
        rid=e.start(self.db,"T",paper,"Study 1. "+paper,background=False)
        s=e.snapshot(self.db,rid)
        self.assertEqual(s["links"][0]["premise"],"light travels through glass")
        self.assertEqual(s["rows"][5]["readers"]["Cues"]["external"],e.PASSAGE)
        self.assertIsNone(s["rows"][5]["readers"]["Cues"]["external_score"])
        self.assertTrue(e.anchor("xx","x")["ambiguous"])
        self.assertEqual(e.argument_links("A. B."),[])

    def test_nonsense_is_never_resolved(self):
        paper="We define blorp as the moving zorb. We claim every zorb is a blorp. Therefore the moon is evidence [1]."
        s=e.snapshot(self.db,e.start(self.db,"T",paper,background=False))
        labels={r["readers"][k]["paper"] for r in s["rows"] for k in e.PYTHON}
        self.assertLessEqual(labels,{e.FOUND,e.ABSENT})

    def test_interrupted_work_is_reported(self):
        rid=self.launch(background=False)
        with e.connect(self.db) as con:
            con.execute("UPDATE jobs SET state='running' WHERE first=1")
        e.recover(self.db)
        states=[j["state"] for j in e.snapshot(self.db,rid)["jobs"]]
        self.assertEqual(states[0],"interrupted")
        self.assertEqual(set(states[1:]),{"awaiting import"})

    def test_earlier_database_keeps_its_questions_and_rows(self):
        rid=self.launch(background=False)
        old=json.dumps(dict(paper="Resolved",external="Partial",duty="Argue here",quote="",reference="",
                            reason="r",need="n",step=1,paper_score=2,external_score=1))
        with e.connect(self.db) as con:
            con.execute("ALTER TABLE runs DROP COLUMN questions")
            con.execute("UPDATE readings SET result=? WHERE step=1 AND reader='Cues'",(old,))
        e.setup(self.db)
        row=e.snapshot(self.db,rid)["rows"][0]
        self.assertEqual(row["question"],e.EARLIER[0][1])
        self.assertEqual((row["readers"]["Cues"]["paper"],row["readers"]["Cues"]["paper_score"]),(e.FOUND,None))
        with e.connect(self.db) as con:
            self.assertEqual(con.execute("SELECT result FROM readings WHERE step=1 AND reader='Cues'").fetchone()[0],old)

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
