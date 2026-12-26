"""Run with python3 smoke.py path/to/built.html and Playwright Chromium."""
import os,shutil
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
    errors = []

    def load(html):
        page = browser.new_page(viewport={"width":1440, "height":950})
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.route("**/*", lambda route: route.fulfill(body=html, content_type="text/html; charset=utf-8"))
        page.goto("http://localhost/atlas.html")
        page.set_default_timeout(4000)
        return page

    p = load(Path(sys.argv[1]).read_bytes())
    p.locator(".historyBadge").first.click()
    assert p.locator("#results article").count() > 0
    p.click("#dismiss")
    p.click("#addTrail")
    p.eval_on_selector("#baseline","x=>x.setSelectionRange(0,3)")
    p.click("#mark")
    p.fill("#revision", "New <hello> $&")
    p.locator("del[data-token]").first.click()
    p.fill("[name=by]", "Reviewer")
    p.fill("[name=why]", "Test revision")
    p.click("#recordForm button.record")
    p.click('[data-review="0"]')
    p.select_option("#kind", "Measurement")
    for key, value in dict(value="0", unit="V", method="meter", why="verified").items():
        p.fill(f"[name={key}]", value)
    p.click("#recordForm button.record")
    p.click("#important")
    assert p.locator("#results article").count() == 1
    with p.expect_download() as download:
        p.click("#json")
    data = json.loads(download.value.path().read_bytes())
    ids = {n["id"] for n in data["nodes"]}
    assert all(e["source"] in ids and e["target"] in ids for e in data["edges"])
    assert any(e["kind"] == "reviews" for e in data["edges"])
    assert any(n["type"] == "token" and n["substantial"] for n in data["nodes"])
    assert any(n["type"] == "measurement" and n["value"] == "0" for n in data["nodes"])
    assert any(n["type"] == "selection" for n in data["nodes"])
    with p.expect_download() as download:
        p.click("#backup")
    restored = load(download.value.path().read_bytes())
    restored.click("#allchanges")
    assert restored.locator("#results article").count() == 19
    restored.click("#dismiss")
    restored.locator("svg g.pill").first.evaluate("el=>el.onclick()")
    restored.click("#addTrail")
    assert restored.input_value("#baseline")
    restored.click("#dismiss")
    for key in restored.evaluate("Object.keys(DATA.datasets)"):
        restored.locator(f'[data-dataset="{key}"]').first.evaluate("el=>el.click()")
        restored.click("#addTrail")
        assert restored.input_value("#baseline")
        restored.click("#dismiss")
    assert not errors, errors
    print("Trail, export, restore, inference and eight maps passed")
