import os,shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
    for width in [320,390,768,1024,1440]:
        p=browser.new_page(viewport={'width':width,'height':860})
        p.route('**/*',lambda r:r.fulfill(path=Path('Review.html')))
        p.set_default_timeout(2500)
        p.goto('http://localhost/')
        p.evaluate('document.fonts.ready')
        assert p.evaluate("document.fonts.check('16px Inter')")
        def fits():
            assert p.evaluate('document.documentElement.scrollWidth <= window.innerWidth'),width
        fits()
        if width>=761:
            for el in p.locator('#orbit button').all():
                el.click()
                assert el.get_attribute('aria-pressed')=='true'
                fits()
        p.click('#guide summary');fits()
        p.click('#dictionary summary');p.fill('#term','proves');fits()
        p.click('#workspace')
        p.click('#sample');p.click('#begin');fits()
        p.close()
    browser.close()
    print('Responsive layout and navigation passed')
