import os,shutil
from playwright.sync_api import sync_playwright
import json,jsonschema
from pathlib import Path
pw=sync_playwright().start()
b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
p=b.new_page(reduced_motion='reduce')
p.set_default_timeout(4500)
errors=[]
p.on('pageerror',lambda e:errors.append(str(e)))
p.route('http://localhost/',lambda r:r.fulfill(path='index.html'))
p.goto('http://localhost/')
print(errors)
p.click('[data-nav=spine]')
p.click('#saveReview + button')
for kind in ['spine','simulation','run','long']:
 if kind=='simulation':
  p.click('.nav-btn[data-nav=simulation]')
  p.click('#testRole')
  p.click('#saveTests + button')
 if kind=='run':p.click('#view-print [data-paper=run]')
 if kind=='long':
  d=json.load(open('audit.json'))
  d['answers'][2]=('Check this definition against the evidence. '*600)+'LASTANSWER'
  p.set_input_files('#paperFile',dict(name='test.json',mimeType='application/json',buffer=json.dumps(d).encode()))
 p.wait_for_selector('#formats:visible')
 with p.expect_download() as dl:p.click('#kitJSON')
 a=json.loads(dl.value.path().read_text())
 jsonschema.validate(a,json.load(open('schema.json')))
 with p.context.expect_page() as pop:p.click('#previewPaper')
 q=pop.value
 q.wait_for_load_state()
 print(kind,q.title(),q.locator('details.level').count(),errors)
 assert q.locator('details.level').count()==13
 if kind in ['spine','long']:
  q.pdf(path='/tmp/'+kind+'.pdf',format='Letter')
 q.close()
assert not errors
b.close()
pw.stop()
