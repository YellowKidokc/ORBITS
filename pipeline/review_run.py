"""Reassess a Run 3 JSON export or ZIP locally without executing archive code."""
import argparse
from collections import Counter
import json
from html import escape
from pathlib import Path
from zipfile import ZipFile, is_zipfile

from atom_catalog import catalog, classify_case, render_atoms
from case_review import (assess, fingerprint, grade_index, impact_index,
                         render_review, review_index, review_rows)


def load(path):
    if not is_zipfile(path):
        return json.loads(path.read_text(encoding="utf-8-sig"))
    with ZipFile(path) as archive:
        matches = [item for item in archive.infolist()
                   if Path(item.filename).name == "raw3.json"]
        if len(matches) != 1 or matches[0].file_size > 32 * 1024 * 1024:
            raise ValueError("Expected one raw3.json under 32 MiB")
        return json.loads(archive.read(matches[0]).decode("utf-8-sig"))


def index_run(data):
    documents = {k:v for k,v in data.items() if k != "_cross"}
    links = list(data.get("_cross", []))
    for doc, group in documents.items():
        for link in group.get("connections", []):
            links.append({**link,"from":doc+"."+link["from"], "to":doc+"."+link["to"],
                          "type":link["type"]})
    return documents, impact_index(links)


def audit(data, reviews):
    documents, edges = index_run(data)
    for doc, group in documents.items():
        passages = {s["id"]:s["text"] for s in group["sents"]}
        revision = fingerprint(passages)
        grades = grade_index(group["grades"])
        for case in group["cases"]:
            key = doc+"."+case["id"]
            result = assess(key,case,grades[case["id"]],passages,revision,reviews,edges)
            yield key, case, result, passages


def filter_controls(results):
    counts = Counter(atom for row in results.values()
                     for atom in {hit["atom_id"] for hit in row["atom_candidates"]})
    choices = ['<option value="">All cases</option>', '<option value="none">No suggestions</option>']
    for code in "ORBITS":
        lens = catalog()["concepts"]["LENS."+code]
        choices.append(f'<optgroup label="{escape(lens["name"])}">')
        for atom, sense in catalog()["senses"].items():
            if sense["lens"] == lens["id"] and counts[atom]:
                choices.append(f'<option value="{escape(atom)}">{escape(sense["name"])} ({counts[atom]})</option>')
        choices.append("</optgroup>")
    return ('<label>Find cases by suggested sense <select id="sense">' + "".join(choices) +
            '</select></label> <output id="total" aria-live="polite"></output>')


FILTER_SCRIPT = """
<script>
const select = document.getElementById("sense");
function showCases() {
  let total = 0;
  for (const article of document.querySelectorAll("article")) {
    const atoms = article.dataset.senses;
    article.hidden = select.value === "none" ? Boolean(atoms)
      : Boolean(select.value) && !atoms.split(" ").includes(select.value);
    if (!article.hidden) total++;
    for (const hit of article.querySelectorAll("[data-atom]"))
      hit.hidden = Boolean(select.value) && select.value !== hit.dataset.atom;
    const panel = article.querySelector("details.matches");
    if (panel) panel.open = Boolean(select.value) && !article.hidden;
  }
  document.getElementById("total").textContent = total + " cases";
}
select.addEventListener("change",showCases);
showCases();
</script>"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input",type=Path)
    parser.add_argument("output",type=Path,help="New private output directory")
    parser.add_argument("--reviews",type=Path)
    args = parser.parse_args()
    reviews = review_index(json.loads(args.reviews.read_text(encoding="utf8")) if args.reviews else [])
    results = {}
    template = []
    cards = []
    changed = 0
    for key, case, result, spans in audit(load(args.input),reviews):
        old = case.get("standing","Unknown")
        new = result["standing"]
        changed += old != new
        matches = classify_case(case,spans)
        results[key] = dict(result,previous=old,atom_registry=catalog()["registry"],atom_candidates=matches)
        template.extend(review_rows(key,case,result))
        atom_ids = " ".join(sorted({m["atom_id"] for m in matches}))
        cards.append(f'<article data-senses="{escape(atom_ids)}"><code>{escape(key)}</code><h2>{escape(case["claim"])}</h2>'
                     f'<p>{escape(old)} → <strong>{escape(new)}</strong></p>'
                     + render_review(case,result,spans) + render_atoms(matches) + '</article>')
    summary = f"{len(results)} cases · {changed} changed standings"
    page = """<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>ORBITS · Case review</title><style>
body{margin:3rem auto;padding:0 1rem;max-width:48rem;background:#faf9f6;color:#153036;font:17px/1.5 system-ui}
select{max-width:100%;font:inherit;color:inherit;padding:.4rem;border:1px solid #b8cac6;border-radius:.4rem}output{margin-left:.6rem}details{margin:.75rem 0}article{margin-top:1rem;border-top:1px solid #b8cac6;padding:1.5rem 0} h2{font:1.35rem Georgia;line-height:1.3}
code,summary,strong{color:#076658}summary{cursor:pointer}details{border-left:3px solid #dbac66;padding-left:1rem}
</style><h1>Case review</h1>""" + summary + """
<p>Archived standing → reviewed standing. A missing review leaves direct relevance open.
Follow the cited sentences in the run extract. Links suggest where to check next.</p>"""
    args.output.mkdir(parents=True,exist_ok=False)
    for name, payload in [("assessment",results),("review_template",template)]:
        (args.output / (name+".json")).write_text(json.dumps(payload,ensure_ascii=False,indent=2),encoding="utf8")
    (args.output / "index.html").write_text(page+filter_controls(results)+"".join(cards)+FILTER_SCRIPT,encoding="utf8")
    print(summary)


if __name__ == "__main__":
    main()
