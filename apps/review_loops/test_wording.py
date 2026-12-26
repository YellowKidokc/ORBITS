"""Browser test of private lexicon load, pauses and variance decisions."""
import hashlib,os,shutil
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
    p=b.new_page()
    p.set_default_timeout(2500)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    requests=[]
    def serve(route):
        requests.append(route.request.url)
        route.fulfill(body=page,content_type='text/html; charset=utf-8')
    # A clone without the private registry builds a different lexicon. The page must
    # refuse a lexicon that does not match its pin and accept one that does.
    pin=Path('lexicon.sha256').read_text().strip()
    local=hashlib.sha256(Path('Lexicon.json').read_bytes()).hexdigest()
    page=Path('public/index.html').read_text(encoding='utf8')
    assert pin in page
    page=page.replace(pin,'0'*64)
    p.route('**/*',serve)
    p.goto('https://orbits.example.org/')
    p.click('#dictionary summary')
    p.set_input_files('#loadLex','Lexicon.json')
    p.wait_for_function("document.querySelector('#alert').textContent")
    assert 'Full' not in p.inner_text('#edition')
    page=page.replace('0'*64,local)
    p.goto('https://orbits.example.org/')
    p.click('#dictionary summary')
    p.set_input_files('#loadLex','Lexicon.json')
    p.locator('#edition',has_text='Full').wait_for()
    p.click('#dictionary summary')
    p.fill('#term','proves')
    assert 'proves' in p.inner_text('#entries')
    p.click('#dictionary summary')
    p.fill('#paper','X proves Y.')
    p.click('#split');p.select_option('#modeSelect','guided');p.click('#begin')
    assert p.inner_text('mark')=='proves'
    p.fill('#a','Proof');p.fill('#b','Support')
    for k,v in [('effectA','Strengthens'),('effectB','Weakens'),('choice','A')]:p.select_option('#'+k,v)
    p.fill('#reason','Author uses categorical language.');p.click('#record')
    for i,(mode,a,j,result) in enumerate([
        ('Same relation and scope','Conclusive within scope','Plausible','Overstatement'),
        ('Same relation and scope','Tentative possibility','Established within scope','Understatement'),
        ('Different relationship','Identity','Analogy','Different relationship')]):
        p.select_option('#choice','Conditional')
        p.fill('#assertion','X establishes Y')
        p.fill('#trigger','proves')
        p.select_option('#mode',mode)
        for k,v in [('asserted',a),('justified',j)]:
            if i<2:p.select_option('#'+k,v)
            else:p.fill('#'+k,v)
        p.fill('#evidence','Hypothetical test fixture, no claim of truth.')
        p.fill('#reason','Example only')
        assert result in p.inner_text('#variance')
        if i==0:
            p.click('#hold');p.reload()
            assert p.input_value('#trigger')=='proves'
            p.click('#record')
            assert 'confirm' in p.inner_text('#alert')
        p.check('#approve')
        p.click('#record')
        assert p.evaluate('s.args[0].answers.at(-1).variance')==result
    assert p.evaluate('s.args[0].answers.at(-1).locations[0].start')==2
    assert not errors,errors
    assert set(requests)=={'https://orbits.example.org/'},requests
    print('Passed private import, search, hold, confirmation, all three comparisons and span check.')
    b.close()
