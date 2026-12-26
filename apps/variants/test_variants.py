import json
from pathlib import Path
import tempfile
import unittest
from variants import build, load, models, prepare, HERE


class VariantTests(unittest.TestCase):
    def test_reach(self):
        data = load(HERE / "inputs")
        model = next(m for m in data["models"] if m["name"] == "Example · Alarm rule")
        self.assertEqual(len(model["variants"]), 2)
        self.assertEqual(model["routes"]["D"], {"P":"D","C":"P"})

    def test_orbits_cycle(self):
        record = {"schema":"orbits.record.v1", "cases":[{"id":k,"claim":k} for k in "AB"],
                  "links":[{"from":"A","to":"B","type":"depends_on"}]}
        m = next(models(record,"test"))
        self.assertEqual(prepare(m)["routes"]["B"], {"A":"B"})
        m["edges"].append(["A","B","supports"])
        self.assertEqual(prepare(m)["cycles"], ["A","B"])
        m["edges"].append(["A","C","supports"])
        with self.assertRaises(ValueError):
            prepare(m)

    def test_graph(self):
        def reading(id, level, **more):
            return {"id":id,"case":"C","level":level,"bit":"d","reader":"A","answer":id,"status":"",
                    "depends_on":[],"replaces":None,**more}
        g = {"schema":"orbits.graph.v1","bits":[{"digest":"d","name":"SPINE","version":"1"}],
             "cases":[{"id":k,"wordings":[{"text":k}]} for k in "CD"],
             "links":[{"from":"D","to":"C","type":"Depends on"},{"from":"C","to":"D","type":"Depends on","withdrawn":{"time":"now"}}],
             "readings":[reading("R1",1),reading("R2",2,depends_on=["R1"]),reading("R3",1,replaces="R1")]}
        m = prepare(next(models(g,"g")))
        self.assertEqual({n["id"] for n in m["nodes"]}, {"C","D","R2","R3"})
        self.assertEqual(set(m["routes"]["R3"]), {"R2","C","D"})
        self.assertEqual(m["cycles"], [])

    def test_checksum_and_render(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)/"inputs"
            folder.mkdir()
            (folder/"notes.md").write_text("</script>\n\nNext",encoding="utf8")
            data = load(folder)["models"][0]
            v = {"schema":"orbits.variant.v1","model":"notes","digest":data["digest"],
                 "name":"v","changes":[{"id":"1","action":"withhold"}]}
            (folder/"v.json").write_text(json.dumps(v))
            out = folder.parent/"page.html"
            build(folder,out)
            page = out.read_text(encoding="utf8")
            self.assertIn(r"\u003c/script>",page)
            self.assertNotIn("/*MODEL_DATA*/",page)
            (folder/"notes.md").write_text("changed")
            results = load(folder)
            self.assertEqual(results["models"][0]["variants"],[])
            self.assertIn("changed source",results["notices"][0])


class ResolutionTests(unittest.TestCase):
    def test_external_result_cannot_close_local_gap(self):
        from resolution import decision
        self.assertEqual(decision("Not discussed", "Resolved", "Cite and apply"), "Cite and apply")
        self.assertEqual(decision("Partial", "Resolved", "Argue here"), "Supply argument")
        self.assertEqual(decision("Resolved", "Unreviewed", "Cite and apply"), "Check source")
        self.assertEqual(decision("Resolved", "Resolved", "Cite and apply"), "Duty met")
        self.assertEqual(decision("Resolved", "Contested", "Argue here"), "Address challenge")

    def test_questions_come_from_spine(self):
        from resolution import RUNGS, EARLIER
        spine = json.loads((HERE.parent/"guided"/"spine.json").read_text(encoding="utf8"))["levels"]
        self.assertEqual(RUNGS, [(x["label"], x["question"]) for x in spine])
        self.assertEqual([a for a, _ in RUNGS], [a for a, _ in EARLIER])

    def test_conditional_and_scope(self):
        from resolution import decision, policy
        self.assertEqual(len(policy()["rungs"]), 13)
        self.assertEqual(decision("Conditional", "Unresolved", "Declare assumption"), "Conditional only")
        self.assertEqual(decision("Outside scope", "Resolved", "Argue here"), "Check omission")
        self.assertEqual(decision("Outside scope", "Unreviewed", "Outside scope"), "Excluded")
