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
    # The argument map draws only recorded links: ARG2 builds on what ARG1 argues.
    say=lambda i,x:{'id':i,'text':x,'quote':'','standing':'author','speaker':''}
    level=lambda n,a='':{'order':n,'answers':[{'text':x,'quote':'','by':'author'} for x in a.split('|') if x],'finding':'Conditional','open':''}
    def read(arg,uses):return {'argument':arg,'new_statements':[],'axiom_tests':[],'uses':[{'statement':s,'role':r,'against':a} for s,r,a in uses],'levels':[level(n,'First point.|Second **point**.' if n==6 else '') for n in range(1,14)]}
    arg=lambda i,t:{'id':i,'title':i,'question':'','direction':'not_stated','target':t,'standing':'author'}
    paper={'model':'m','calls':[],'map':{'not_examined':[],'statements':[say('R1','One.'),say('R2','Two.'),say('R3','Three.'),say('R4','<b>Four</b>')],'arguments':[arg('ARG1','R2'),arg('ARG2','R3')]},
        'readings':[read('ARG1',[('R1','axiom','')]),read('ARG2',[('R2','premise',''),('R4','challenge','R2')])]}
    assert load({**scan,'reports':[],'paper':paper})==(False,'Old scan')
    # The cover states the author's end claim, its axioms and the finding from the record. Gaps are named once, in Review.
    cover=q.locator('#cover').inner_text();assert 'Three.' in cover and 'One.' in cover and 'Holds on its conditions' in cover and 'No person has approved it' in cover,cover
    assert q.locator('.cover-orbit g.on:not(.lens)').count()==13 and 'open item' in q.locator('#review-open').text_content()
    q.locator('.path-link[data-view=levels]').click();assert not q.locator('#level-alerts .notice.error').is_visible() and not q.locator('.blank-proposal').first.is_visible()
    q.locator('.path-link[data-view=arguments]').click()
    assert q.eval_on_selector_all('.arg-map [data-from]','l=>l.map(e=>[e.dataset.from,e.dataset.to])')==[['ARG1','ARG2']]
    q.locator('[data-map-node=ARG1]').click();assert 'ARG2 must be read again' in q.locator('.map-says').inner_text()
    assert q.locator('#ARG2 .argument-top .arg-no b').inner_text()=='2' and q.locator('.arg-map .arg-no').count()==2 and q.locator('.level .arg-head').count()==26
    q.locator('.path-link[data-view=levels]').click();q.locator('details.level').nth(5).evaluate('e=>{e.open=true}');fold=q.locator('.level').nth(5)
    assert not fold.locator('.fold-body').first.is_visible() and fold.locator('.fold-state').first.inner_text().startswith('Conditional')
    fold.locator('.fold-all').click();assert fold.locator('.fold-body:visible').count()==2;fold.locator('.fold-all').click()
    q.locator('.path-link[data-view=arguments]').click()
    second=q.locator('#ARG2 .arg-figure');assert 'under attack' in second.locator('.ground.hit').inner_text().lower()
    assert '<b>Four</b>' in second.locator('.attack').inner_text() and 'No reply recorded' in second.inner_text()
    assert second.locator('.because li').count()==2 and second.locator('.because strong').inner_text()=='point'
    # Every record the scan asks for is printed at its level, inside its own argument.
    full=json.loads(json.dumps(paper));full['readings'][1].update(
        definitions=[{'term':'cost','meaning':'What was paid','quote':'','sense':'shifts','difference':'Pain, then price'}],weakest_step={'step':'Two to three','why':'No rule','falls':''},
        evidence=[{'statement':'R2','kind':'none_offered','source':'','supports':'','does_not_support':'Fairness'}],kill_conditions=[{'statement':'R3','would_show_wrong':'A counted case','boundary':''}],
        attacks=[{'statement':'R2','objection':'It could be luck','kind':'undercut','step':'Two to three','result':'landed','why':'None given','falls':'R3'}],adversary={'model':'m','same_reader':True},
        verdicts=[{'statement':'R3','result':'overstated','why':'Too wide','defensible':'Sometimes three','falls':''}])
    assert not load({**scan,'reports':[],'paper':full,'source':{**scan['source'],'title':'Four calls'}})[0]
    q.locator('.path-link[data-view=levels]').click()
    for n,*want in((3,'Pain, then price'),(6,'Two to three'),(7,'none offered','Fairness'),(9,'It could be luck','landed','A counted case','not stated'),(13,'overstated','Sometimes three')):
        got=q.locator('.level').nth(n-1).locator('.arg-fold').nth(1).text_content();assert all(w in got for w in want),(n,got)
    q.locator('.path-link[data-view=arguments]').click();got=q.locator('#ARG2').text_content();assert all(w in got for w in('Undercut','It could be luck','None given','A counted case')),got
    assert '1 landed' in q.locator('#method-rows').text_content() and 'not independent' in q.locator('#method-rows').text_content()
    assert not errors,errors
    b.close()
print('Report import passed.')
