import os,shutil
from playwright.sync_api import sync_playwright
from desktop import ThreadingHTTPServer,Handler,ROOT
from threading import Thread
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as srv, sync_playwright() as pw:
    Thread(target=srv.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
    for mobile in [False,True]:
        p=b.new_page(viewport={'width':390 if mobile else 1240,'height':850})
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.set_default_timeout(2400)
        if mobile:p.route('**/*',lambda r:r.fulfill(path=ROOT/'public'/'index.html'))
        p.goto('http://127.0.0.1:%d/'%srv.server_port)
        assert not errors,errors
        p.click('#sample');p.select_option('#modeSelect','guided');p.click('#begin')
        assert p.locator('mark').inner_text()=='Both'
        assert p.is_disabled('[data-id="J"]')
        p.fill('#reason','Context needed');p.click('#hold');p.reload()
        assert p.input_value('#reason')=='Context needed'
        if not mobile:
            p.fill('#q','tuition');p.click('#corpus');p.wait_for_selector('#library p')
        p.fill('#a','Two people');p.fill('#b','Two groups')
        for k,v in [('effectA','Neutral'),('effectB','Unclear'),('choice','A')]:p.select_option('#'+k,v)
        p.click('#record')
        assert p.locator('mark').inner_text()=='before'
        p.click('[data-id="A2"]')
        assert p.locator('mark').inner_text()=='Only'
        p.click('[data-id="A1"]')
        p.locator('details:has([data-reopen]) summary').first.click()
        p.on('dialog',lambda d:d.accept('Review quantifier again'))
        p.click('[data-reopen]')
        assert 'Review quantifier again' in p.inner_text('#work')
        with p.expect_download() as dl:p.click('#save')
        p.set_input_files('#open',dict(name='test.json',mimeType='application/json',buffer=dl.value.path().read_bytes()))
        p.wait_for_selector('mark')
        assert not errors,errors
        assert p.evaluate('document.body.scrollWidth<=window.innerWidth')
        print('passed',mobile)
    b.close();srv.shutdown()
