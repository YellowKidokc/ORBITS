"""Saved work, permissions, honest reports and offline import. Run after build.py."""
import json,os,shutil,subprocess,sys,tempfile
from pathlib import Path
import jsonschema
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
sys.path[:0]=[str(root.parent/'dual_review')]
import engine
schema=json.loads((root/'schema.json').read_text(encoding='utf-8'))
def upload(name,value):return dict(name=name,mimeType='application/json',buffer=json.dumps(value).encode())
with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
    p=b.new_page(viewport=dict(width=1280,height=800),reduced_motion='reduce')
    p.set_default_timeout(5000)
    errors,network=[],[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.on('request',lambda r:r.url.startswith('http') and network.append(r.url))
    # Opened from disk, on a chapter link.
    p.goto((root/'index.html').as_uri()+'#guide-human')
    assert p.locator('.g-chapter:visible').get_attribute('id')=='guide-human'
    assert p.evaluate("(n=>n.scrollWidth-n.clientWidth)(document.querySelector('.nav-btn').parentElement)")<=0
    assert p.evaluate("""async()=>{const plain=new Function('globalThis',digestText+';return digestText')({})
      for(const t of ['','abc','é🌙'.repeat(40),'x'.repeat(55),'x'.repeat(56),'y'.repeat(100003)])if(await plain(t)!==await digestText(t))return false
      return true}""")
    # SPINE keeps, reopens and rechecks work. One visit to a field is one change.
    p.click('.nav-btn[data-nav=spine]');p.click('#own')
    p.evaluate("document.querySelectorAll('#sheet details').forEach(d=>d.open=true)")
    def answer(i):return f'textarea[data-field=answers][data-i="{i}"]'
    p.locator(answer(0)).press_sequentially('typed one key at a time')
    for i in range(1,13):p.fill(answer(i),'God Is' if i==1 else f'Answer {i}')
    assert p.evaluate('current.changes.length')==13
    assert 'Axiom' in p.inner_text('#guard')
    p.fill(answer(2),'A new definition')
    assert 'Recheck' in p.inner_text('#progress') and 'Assessment' in p.inner_text('#progress')
    p.click('[data-holds="3"]')
    p.reload()
    assert p.input_value(answer(2))=='A new definition' and 'Proposition' not in p.inner_text('#progress')
    with p.expect_download() as d:p.click('#saveReview')
    saved=json.loads(d.value.path().read_text(encoding='utf-8'))
    p.click('#startOver');assert not p.input_value(answer(2))
    p.set_input_files('#reviewFile',upload('s.json',saved))
    p.wait_for_function("document.querySelector('[data-field=answers][data-i=\"2\"]').value==='A new definition'")
    p.set_input_files('#reviewFile',upload('bad.json',{'answers':['one']}))
    p.wait_for_function("document.querySelector('#kept').textContent.startsWith('Could not open')")
    assert p.input_value(answer(2))=='A new definition'
    # The story obeys the matrix.
    blocked=p.evaluate("""()=>{const r=DATA.permissionMatrix.find(r=>r.operation==='SELECT'),k=Object.keys(r.permissions).find(k=>k.endsWith('Person — Self')),was=r.permissions[k]
      const seen=['🔴','🟡'].map(m=>{r.permissions[k]=m;advance(0);advance(3);advance(4,'gentle');return document.querySelector('#moment').textContent.startsWith('t3')&&!document.querySelector('#controls').textContent.includes('gentle')})
      r.permissions[k]=was;return seen}""")
    assert blocked==[True,True]
    # A failed import leaves the loaded run alone.
    p.click('#moreNav');p.click('.nav-btn[data-nav=run]');assert p.is_visible('#refNav');before=p.evaluate('RUN.run_id')
    p.set_input_files('#run-file',upload('junk.json',{'run_id':'JUNK','claims':'text'}))
    p.wait_for_function("document.querySelector('#run-error').textContent.includes('failed')")
    assert p.evaluate('RUN.run_id')==before
    # Reports from every review app.
    db=Path(tmp)/'r.sqlite';engine.setup(db)
    dual=engine.snapshot(db,engine.start(db,'','',mode='example',background=False))
    text='Premise: P. Premise: P -> Q. Conclusion: Q.\nPremise: Q. Premise: Q -> P. Conclusion: P.'
    loops=b.new_page();loops.goto((root.parent/'review_loops/public/index.html').as_uri())
    loop=loops.evaluate("t=>api.start(t,[{start:0,end:43,title:'One'},{start:44,end:87,title:'Two'}],'run')",text)
    p.click('.nav-btn[data-nav=print]')
    def report(value):
        p.set_input_files('#paperFile',upload('r.json',value))
        p.wait_for_function("!document.querySelector('#ready').textContent.startsWith('Preparing')")
        assert p.is_visible('#formats'),p.inner_text('#ready')
        with p.expect_download() as d:p.click('#kitJSON')
        kit=json.loads(d.value.path().read_text(encoding='utf-8'));jsonschema.validate(kit,schema)
        # Kimi's own checker verifies every quotation, offset and heading.
        for f in ('kimi/render.py','kimi/migrate.py','shell.html','schema.json'):shutil.copy(root/f,tmp)
        (Path(tmp)/'case.json').write_text(json.dumps(kit),encoding='utf-8')
        r=subprocess.run([sys.executable,'render.py','case.json'],cwd=tmp,capture_output=True,text=True)
        assert r.returncode==0,r.stderr[-600:]
        with p.context.expect_page() as page:p.click('#previewPaper')
        page.value.wait_for_load_state()
        return kit,page.value
    kit,q=report(saved);c=kit['companion']
    assert len(c['change_log'])==len(saved['review']['changes'])+1 and len(c['recheck_queue'])==9
    assert '0 wording records' in q.inner_text('#report-vitals') and 'not run' in q.text_content('#unsupported-list')
    def load(value):
        q.click('#import-open');q.fill('#json-text',json.dumps(value));q.click('#json-apply')
        q.wait_for_function("!document.querySelector('#json-apply').disabled")
        message=q.inner_text('#json-error')
        if message:q.click('#json-close')
        return message
    assert load(kit)==''
    kit['companion']['levels'][0]['answer']='Changed';assert 'changed after' in load(kit)
    del kit['companion']['levels'][0]['answer'];assert 'answer is missing' in load(kit)
    q.close()
    kit,q=report(loop);c=kit['companion']
    assert c['source_text']==text and [a['claim'] for a in c['arguments']]==['Q','P'] and len(c['spans'])==2
    assert 'Circular support' in c['levels'][11]['answer'];q.close()
    kit,q=report(dual);c=kit['companion']
    assert c['source_text']==dual['run']['paper'] and all('word match' in l['answer'] for l in c['levels'])
    assert all(c['source_text'][s['start']:s['end']]==s['quote'] for s in c['spans']) and c['spans'];q.close()
    assert not errors,errors
    assert not network,network
    print('Saved work, permissions, reports and offline import passed.')
    b.close()
