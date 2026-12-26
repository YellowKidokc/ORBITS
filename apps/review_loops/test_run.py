import os,shutil
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
    for f in ['Review.html','public/index.html']:
        p=b.new_page()
        p.set_default_timeout(2200)
        p.on('dialog',lambda d:d.accept())
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.route('**/*',lambda r:r.fulfill(path=Path(f)))
        p.goto('http://localhost/')
        p.click('#example');p.click('#begin')
        assert 'Run finished' in p.inner_text('#work'),errors
        assert p.evaluate('s.events.length')==0
        p.reload();p.wait_for_selector('#next')
        p.click('#fresh');p.click('#sample');p.click('#begin')
        assert p.locator('mark').count()==0 and p.is_disabled('[data-id="J"]')
        p.fill('#reason','Which source?');p.click('#hold');p.reload()
        assert p.input_value('#reason')=='Which source?'
        for lane in ['A1','A2','J']:
            assert p.evaluate('id')==lane
            p.select_option('#choice','No conclusion required')
            p.fill('#evidence','Example only')
            p.fill('#reason','Test fixture')
            p.click('#record')
        assert 'Run finished' in p.inner_text('#work')
        p.reload()
        assert 'Run finished' in p.inner_text('#work'),errors
        assert not errors,errors
        print('Run mode passed',f)
    b.close()
