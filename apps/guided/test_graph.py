"""Question sets, the shared graph and Kimi's own report checker. Run after build.py."""
import json,os,shutil,subprocess,sys,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
sys.path[:0]=[str(root.parent/'bits')]
import bits
def upload(name,value):return dict(name=name,mimeType='application/json',buffer=json.dumps(value).encode())
with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
    tmp=Path(tmp)
    for f in ('kimi/render.py','kimi/migrate.py','shell.html','schema.json'):shutil.copy(root/f,tmp)
    def kimi(report):
        (tmp/'case.json').write_text(json.dumps(report),encoding='utf-8')
        r=subprocess.run([sys.executable,'render.py','case.json'],cwd=tmp,capture_output=True,text=True)
        assert r.returncode==0,r.stderr[-600:]
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
    p=b.new_page(viewport=dict(width=1280,height=900),reduced_motion='reduce',accept_downloads=True)
    p.set_default_timeout(6000)
    errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept())
    p.goto((root/'index.html').as_uri()+'#graph')
    assert p.evaluate("(n=>n.scrollWidth-n.clientWidth)(document.querySelector('.nav-btn').parentElement)")<=0
    # Python and the page give each set the same fingerprint.
    assert p.evaluate("Promise.all(BITS.map(bitDigest))")==[x['digest'] for x in bits.load()]
    g=lambda js:p.evaluate(js)
    def says(text):p.wait_for_function("t=>document.querySelector('#graphSays').textContent.includes(t)",arg=text)

    # The pilot: one paper, two question sets.
    p.click('#graphPilot');says('52 readings added')
    p.click('#graphPilot');says('Nothing was added')
    pilot=g('graph');assert len(pilot['cases'])==len(pilot['sources'])==1 and len(pilot['bits'])==2
    assert g("graph.bits.every(b=>b.levels.map(l=>l.label).join()===LEVEL_NAMES.join())")
    assert all(p.evaluate("([r,t])=>!r.span||r.span.ambiguous||[...t].slice(r.span.start,r.span.end).join('')===r.span.quote",[r,pilot['sources'][0]['text']]) for r in pilot['readings'])
    assert p.locator('[data-clash]').count()==6
    p.click('[data-clash="9"]');p.fill('#rule [name=reviewer]','A');p.fill('#rule [name=reason]','B');p.click('#rule button');says('Ruling recorded')
    assert p.inner_text('[data-clash="9"]')=='Ruled'
    # Withdrawing one answer flags what relied on it, in that lane only.
    p.locator('.lanes tbody tr').nth(1).locator('[data-reading]').nth(3).click()
    p.fill('#withdraw [name=reviewer]','A');p.fill('#withdraw [name=reason]','B');p.click('#withdraw button');says('withdrawn')
    assert g("currentReadings(graph).filter(r=>staleReason(graph,r)).map(r=>r.lane+r.level)")==['pilot-spine%d'%i for i in range(3,14)]
    before=g('graph')
    p.reload();assert g('graph')==before
    with p.expect_download() as d:p.click('#graphSave')
    saved=json.loads(d.value.path().read_text(encoding='utf-8'));assert saved==before
    p.click('#graphClear');assert g('graph.readings.length')==0
    p.set_input_files('#graphFile',upload('g.json',saved));says('readings added');assert g('graph')==before
    # Damaged or altered files add nothing.
    for change in (lambda x:x['readings'][3].update(answer='Changed'),lambda x:x['readings'][3].update(depends_on=['nope']),lambda x:x['sources'][0].update(text='x'),lambda x:x['bits'][0]['levels'].reverse()):
        bad=json.loads(json.dumps(saved));change(bad)
        p.set_input_files('#graphFile',upload('bad.json',bad));says('Nothing was added');assert g('graph')==before
    view=g('graphView(graph)');ids={n['id'] for n in view['nodes']}
    assert all(e['source'] in ids and e['target'] in ids for e in view['edges'])
    assert {'cites','reads','used bit','depends on','replaces','conflicts with','rules on'}<={e['kind'] for e in view['edges']}

    def report():
        p.wait_for_function("/open notes|does not|Choose|holds/.test(document.querySelector('#ready').textContent)")
        assert p.is_visible('#formats'),p.inner_text('#ready')
        with p.expect_download() as d:p.click('#kitJSON')
        r=json.loads(d.value.path().read_text(encoding='utf-8'));kimi(r);return r['companion']
    p.click('#claimPrint');c=report()
    assert c['source_text']==saved['sources'][0]['text'] and len(c['decision_history'])==1
    assert {m['method'].split(' · ')[0] for m in c['method_reviews']}=={'SPINE v1','Review questions v1'}
    assert all(any(i.startswith('R') for i in l['record_ids']) for l in c['levels'])
    assert 'Partial' in c['review']['position'] and 'Evidence: Unresolved' in c['review']['unknowns'] and c['levels'][0]['bottom_up'].startswith('Answered')
    assert sum('findings differ' in x for x in c['unsupported_sections'])==5 and len(c['recheck_queue'])==11

    # SPINE answers reach the graph, and each set keeps its own.
    p.click('.nav-btn[data-nav=spine]');p.click('#own')
    opened="document.querySelectorAll('#sheet details').forEach(d=>d.open=true)"
    a=lambda i:f'textarea[data-field=answers][data-i="{i}"]'
    p.fill('#subject','All systems must pass before launch');p.fill('#reviewer','Tester');p.evaluate(opened)
    p.fill(a(0),'First');p.fill(a(1),'Second');p.select_option('select[data-field=findings][data-i="1"]','Resolved')
    p.click('#wordCheck');found=p.inner_text('#bitSays');assert all(w in found for w in ('“all”','“must”','“before”'))
    kimi_set=next(x['digest'] for x in bits.load() if x['id']=='kimi-report')
    p.select_option('#bit',kimi_set);p.evaluate(opened)
    assert p.input_value(a(0))=='' and p.input_value('textarea[data-field=questions][data-i="0"]').count('\n')==2
    p.fill(a(1),'Other');p.select_option('select[data-field=findings][data-i="1"]','Contested')
    p.select_option('#bit',bits.load()[0]['digest']);p.evaluate(opened)
    assert p.input_value(a(0))=='First' and p.input_value('select[data-field=findings][data-i="1"]')=='Resolved'
    mine="graph.cases.find(c=>claimOf(c).startsWith('All systems')).id"
    assert g(f"conflictsOf(graph,{mine}).map(x=>x.level)")==[2]
    # Rewording a claim flags the answers given to the old wording. Still holds clears one.
    p.fill('#subject','All systems should pass before launch');p.press('#subject','Tab')
    assert g(f"graph.cases.find(c=>c.id==={mine}).wordings.length")==2
    p.click('[data-holds="0"]')
    assert g(f"currentReadings(graph,{mine}).filter(r=>r.lane!=='words'&&r.question===spine.levels[0].question).map(r=>staleReason(graph,r))")==['']
    p.reload();p.click('.nav-btn[data-nav=spine]');assert p.input_value('#reviewer')=='Tester'
    n=g('graph.readings.length');p.click('.nav-btn[data-nav=graph]');assert g('graph.readings.length')==n
    p.click('.nav-btn[data-nav=spine]')
    with p.expect_download() as d:p.click('#saveReview')
    review=json.loads(d.value.path().read_text(encoding='utf-8'))
    # A set with a changed level is refused. A new one loads.
    own=json.loads(json.dumps({k:v for k,v in bits.load()[0].items() if k!='digest'}));own.update(id='mine',name='My set');own['levels'][0]['questions']=['Mine?']
    bad=json.loads(json.dumps(own));bad['levels'][0]['label']='Start'
    p.set_input_files('#bitFile',upload('b.json',bad));p.wait_for_function("document.querySelector('#bitSays').textContent.includes('must stay named')")
    p.set_input_files('#bitFile',upload('b.json',own));p.wait_for_function("document.querySelector('#bitSays').textContent==='My set v1 loaded.'")
    assert p.input_value('textarea[data-field=questions][data-i="0"]')=='Mine?'

    # A set that is no longer built in stays in the menu of a review that used it.
    p.evaluate("extraBits.length=0;edit(1)");assert p.locator('#bit option:checked').inner_text()=='My set v1'
    p.select_option('#bit',bits.load()[0]['digest']);assert p.locator('#bit option',has_text='My set v1').count()==1

    # Claims, links and circular support.
    p.click('.nav-btn[data-nav=graph]')
    p.click('summary:has-text("Add a paper or claim")')
    def claim(text,quote=''):
        p.fill('#claimForm [name=claim]',text);p.fill('#claimForm [name=title]','Paper');p.fill('#claimForm [name=quote]',quote);p.fill('#claimForm [name=text]','é One. Two.')
        p.click('#claimForm button')
    claim('One','Three');says('not in the paper')
    claim('One','One.');says('Claim added');claim('Two','Two.')
    p.click('summary:has-text("Link two claims")')
    def link(a,b):
        p.select_option('#linkForm [name=from]',label=a);p.select_option('#linkForm [name=to]',label=b)
        p.fill('#linkForm [name=reviewer]','T');p.fill('#linkForm [name=reason]','r');p.click('#linkForm button')
    link('One','Two');says('Link added.');link('Two','One');says('circle')
    assert g("graph.cases.filter(c=>isCircular(graph,c.id)).map(claimOf)")==['One','Two']
    p.click('#graphPrint');c=report()
    assert sum('Circular support' in x for x in c['unsupported_sections'])==2 and len(c['arguments'])==4
    # A review opened on another computer lands on the same IDs.
    p.click('.nav-btn[data-nav=graph]');p.click('#graphClear')
    q=b.new_context(accept_downloads=True).new_page();q.goto((root/'index.html').as_uri()+'#graph')
    q.set_input_files('#graphFile',upload('r.json',review));q.wait_for_function("document.querySelector('#graphSays').textContent.includes('3 readings added')")
    q.set_input_files('#graphFile',upload('r.json',review));q.wait_for_function("document.querySelector('#graphSays').textContent.includes('Nothing was added')")
    # Argument reviews.
    loops=b.new_page();loops.goto((root.parent/'review_loops/public/index.html').as_uri())
    text='Premise: P. Premise: P -> Q. Conclusion: Q.\nPremise: Q. Premise: Q -> P. Conclusion: P.'
    loop=loops.evaluate("t=>api.start(t,[{start:0,end:43,title:'One'},{start:44,end:87,title:'Two'}],'run')",text)
    q.set_input_files('#graphFile',upload('l.json',loop));q.wait_for_function("graph.cases.some(c=>c.origin.startsWith('passage'))")
    assert 'Circular support' in q.evaluate("graph.readings.find(r=>r.level===12).answer")
    record=dict(schema='orbits.record.v1',run_id='X',source=dict(title='T',text='A. B.'),cases=[dict(id='A',claim='A'),dict(id='B',claim='B')],links=[{'from':'A','to':'B','type':'depends_on'}])
    q.set_input_files('#graphFile',upload('x.json',record));q.wait_for_function("graph.links.some(l=>l.type==='Depends on')")
    # The first page leads to every working page, on a phone too.
    m=b.new_page(viewport=dict(width=390,height=844));m.goto((root/'index.html').as_uri())
    assert all(m.locator(f'#primary-nav [data-nav={v}]').bounding_box()['x']+m.locator(f'#primary-nav [data-nav={v}]').bounding_box()['width']<=390 for v in ['guided','simulation','spine','graph','print'])
    assert m.is_hidden('#refNav');m.click('.nav-btn[data-nav=spine]');assert m.is_visible('#view-spine')
    m.click('.nav-btn[data-nav=graph]');assert m.is_visible('#view-graph');m.close()

    # Several axioms on one paper, beside the first example on the same paper.
    r=b.new_context(accept_downloads=True).new_page();r.on('pageerror',lambda e:errors.append(str(e)));r.on('dialog',lambda d:d.accept())
    r.goto((root/'index.html').as_uri()+'#graph')
    r.click('#axiomPilot');r.wait_for_function("graph.links.length===8");r.click('#graphPilot');r.wait_for_function("graph.readings.length===52")
    assert r.evaluate('graph.sources.length')==1
    assert r.evaluate('axiomsOf(graph).map(a=>axiomName(graph,a))')==['A1','A2','A3','A4']
    drop=lambda *ids:r.evaluate("ids=>Object.fromEntries(['c1','c2','c3','c4','c5'].map(c=>[c,without(graph,'CX-'+c,ids.map(i=>'CX-'+i)).state]))",list(ids))
    assert drop('a1')==dict(c1='falls',c2='same',c3='falls',c4='same',c5='same')
    assert drop('a2')==dict(c1='falls',c2='same',c3='same',c4='same',c5='weaker')
    assert drop('a3')==dict(c1='same',c2='falls',c3='same',c4='same',c5='same')
    assert drop('a4')==dict(c1='same',c2='same',c3='same',c4='falls',c5='falls')
    assert drop('a1','a4')==dict(c1='falls',c2='same',c3='falls',c4='falls',c5='falls')
    # Top-down, every axiom rests on A0. Bottom-up, only recorded links count. The record itself is unchanged.
    top=lambda i:r.evaluate("i=>['c1','c2','c3','c4','c5'].map(c=>without(grounded(graph),'CX-'+c,[i]).state)",i)
    assert top('A0')==['falls']*5 and top('CX-a1')==['falls','same','falls','same','same']
    assert r.evaluate("graph.cases.some(isGodIs)||graph.links.some(l=>l.byRule)") is False
    r.check('[data-aside="A0"]');assert r.locator('.axioms tr.differ').count()==5
    r.check('[name=way][value=bottom]');assert r.locator('.axioms tr.differ').count()==0 and r.locator('[data-aside="A0"]').count()==0
    r.check('[name=way][value=top]')
    assert r.evaluate("graphView(graph).edges.filter(e=>e.kind==='rests on by rule'&&e.target==='A0').length")==4
    r.check('[data-aside="CX-a1"]');assert r.locator('.axioms tr.differ').count()==2
    # God Is is A0 and counts once. An axiom argued from a claim is flagged.
    r.click('summary:has-text("Add a paper or claim")')
    def add(text):
        r.fill('#claimForm [name=claim]',text);r.check('#claimForm [name=axiom]');r.click('#claimForm button')
    add('God Is.');r.wait_for_function("document.querySelector('#graphSays').textContent==='Granted as A0.'")
    add('God exists');r.wait_for_function("document.querySelector('#graphSays').textContent.includes('counts once')")
    assert r.evaluate("rootOf(grounded(graph)).byRule") is None
    # Arguing for A0 from an axiom that rests on it is a circle.
    assert r.evaluate("(()=>{const g=JSON.parse(JSON.stringify(graph)),a=rootOf(g);addLink(g,{from:a.id,to:'CX-c3',type:'Depends on',reviewer:'T',reason:'r'});return axiomNotes(g).some(x=>x.includes('circular'))})()")
    r.evaluate("addLink(graph,{from:'CX-a4',to:'CX-c4',type:'Depends on',reviewer:'T',reason:'r'})")
    assert r.evaluate("axiomNotes(graph).some(x=>x.startsWith('A4')&&x.includes('not both'))&&isCircular(graph,'CX-c4')")
    r.evaluate("saveGraph()");was=r.evaluate('graph');r.reload();assert r.evaluate('graph')==was
    r.click('#graphPrint');r.wait_for_selector('#formats:not([hidden])')
    with r.expect_download() as d:r.click('#kitJSON')
    k=json.loads(d.value.path().read_text(encoding='utf-8'));kimi(k)
    assert any('by the ORBITS rule' in y or 'A0' in y for x in k['companion']['arguments'] for y in x['depends_on'])
    assert sum(x['review_status'].startswith('Granted as axiom') for x in k['companion']['arguments'])>=4
    assert not errors,errors
    # Phone width does not overflow the page.
    q.set_viewport_size(dict(width=390,height=800));q.evaluate("drawGraph()");assert q.evaluate('document.documentElement.scrollWidth')<=390
    assert not errors,errors
    print('Question sets, shared graph and Kimi checker passed.')
    b.close()
