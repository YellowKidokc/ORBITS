import os,shutil
from pathlib import Path
import json, re
from playwright.sync_api import sync_playwright
root=Path(__file__).parent
pw=sync_playwright().start()
b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
errors=[]
for width in [1360,390]:
 p=b.new_page(viewport={'width':width,'height':930},reduced_motion='reduce')
 p.set_default_timeout(3500)
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.route('**/*',lambda r:r.fulfill(path=str(root/'index.html')) if r.request.url=='http://localhost/' else r.abort())
 p.goto('http://localhost/')
 p.add_style_tag(content='html{scroll-behavior:auto!important}')
 p.screenshot(path=f'/tmp/guided{width}.png')
 print(width,errors,flush=True)
 p.click('.g-hero .primary')
 for i in range(6):
  c=p.locator('.g-chapter:visible')
  assert c.get_attribute('id')==['guide-god','guide-foundations','guide-human','guide-agent','guide-trinity','guide-rulings'][i]
  a=c.locator('audio')
  a.evaluate('a=>a.play()')
  p.wait_for_timeout(150)
  assert a.evaluate('a=>a.currentTime>0')
  if i==3:
   for l in 'ORBITS':
    p.click(f'[data-guide-letter={l}]')
   for branch in ['gentle','harsh']:
    p.click(f'[data-guide-branch={branch}]')
    assert branch in p.inner_text('#g-choice-detail')
  c.locator('button').filter(has_text=re.compile('^Next ·|Enter simulation')).last.click()
 assert p.is_visible('#view-simulation')
 for i in range(3):p.click('#controls button')
 assert p.locator('#controls button').count()==2
 p.click('#controls button:first-child')
 for answer in ['gentle','harsh']:
  assert answer in p.inner_text('#moment')
  p.click('#controls button')
  if answer=='gentle':p.click('#controls button')
 p.click('#restart')
 assert 't0' in p.inner_text('#moment').lower()
 p.click('#testRole')
 p.screenshot(path=f'/tmp/sim{width}.png')
 print(p.evaluate("""()=>{
 let counts={}
 DATA.permissionAgents.forEach((a,i)=>DATA.permissionMatrix.forEach(r=>{
 who.selectedIndex=i;what.value=r.operation;document.querySelector('#testRole').click()
 const t=trials.at(-1)
 if(t.mark!==Object.values(r.permissions)[i] || !t.mark)throw Error(a.agent+' '+r.operation)
 counts[t.result]=(counts[t.result]||0)+1
 }))
 return counts
 }"""),flush=True)
 def download(sel):
  with p.expect_download() as d:p.click(sel)
  return json.loads(d.value.path().read_text())
 assert len(download('#saveTests')['trials'])==111
 p.click('.nav-btn[data-nav=spine]')
 assert download('#standard')==json.loads((root/'spine.json').read_text())
 assert p.locator('#sheet details').count()==13
 p.click('#own')
 p.select_option('#direction','top_down')
 p.fill('textarea[data-field=answers][data-i="0"]','Changed')
 data=download('#saveReview')['review']
 assert data['answers'][0]=='Changed' and data['direction']=='top_down' and data['changes']
 p.click('#example')
 assert p.input_value('#direction')=='bottom_up'
 for tab in p.locator('.nav-btn').all():
  if not tab.is_visible():p.click('#moreNav')
  tab.click()
  assert p.is_visible('#view-'+tab.get_attribute('data-nav'))
 assert not errors,errors
 p.close()
b.close()
pw.stop()
