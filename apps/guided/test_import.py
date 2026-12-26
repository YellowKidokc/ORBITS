"""The report's own Import button takes a saved file from any ORBITS app."""
import json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
here=Path(__file__).resolve().parent
lenses=[{'key':k,'verdict':'UNKNOWN','reason':'Reason '+k} for k in 'ORBITS']
scan={'schema':'orbits.record.v1','run_id':'r1','source':{'title':'Old scan','text':'Exact words.'},'cases':[],'links':[],'reports':[{'lenses':lenses}]}
spine={'argument':'My SPINE review','direction':'bottom_up','answers':['An answer']+['']*12}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'));c=b.new_context();page=c.new_page()
    page.goto((here/'index.html').as_uri()+'#print');page.click('#blankPaper')
    with c.expect_page() as new:page.click('#previewPaper')
    q=new.value;errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
    def load(value):
        q.click('#import-open');q.fill('#json-text',value if isinstance(value,str) else json.dumps(value));q.click('#json-apply')
        q.wait_for_function("!document.querySelector('#json-apply').disabled")
        blocked=q.locator('#json-dialog').evaluate('d=>d.open')
        said=q.locator('#json-error').inner_text() if blocked else q.locator('#report-title').inner_text()
        if blocked:q.click('#json-close')
        return blocked,said
    # A refusal is readable even on the blank template.
    assert load({'schema':'orbits.series.v1'})[1].startswith('Import blocked. A series file'),load({'schema':'orbits.series.v1'})
    assert 'Choose a Research Studio scan' in load({'a':1})[1]
    assert load(scan)==(False,'Old scan')
    assert 'Reason O' in q.locator('#lens-rows').inner_text() and not q.locator('#blank-style').count()
    assert load(spine)==(False,'My SPINE review')
    q.click('#export-open');own=q.input_value('#json-text');q.click('#json-close')
    assert load(own)==(False,'My SPINE review')
    changed=json.loads(own);changed['companion']['levels'][0]['answer']='Changed'
    assert load(changed)[0]
    assert not errors,errors
    b.close()
print('Report import passed.')
