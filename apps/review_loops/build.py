"""Produce two offline builds plus an optional local lexicon for the hosted app."""
import json,sys,hashlib,base64,html as markup
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'variants'))
from resolution import RUNGS,EARLIER
def read(path):return (here/path).read_text(encoding='utf8')
def generate():
    styles=''
    licenses=[]
    for f,name in [('inter','Inter'),('inter-tight','Inter Tight'),('jetbrains-mono','JetBrains Mono')]:
        font=base64.b64encode((here/'fonts'/f'{f}.woff2').read_bytes()).decode()
        styles+="@font-face{font-family:'"+name+"';font-style:normal;font-weight:100 900;src:url(data:font/woff2;base64,"+font+") format('woff2')}\n"
        licenses.append(name+'\n'+read('fonts/'+f+'-LICENSE.txt'))
    styles+=read('theme.css')
    registered=(here.parent/'argument_lab/registry.json').exists()
    private=json.loads(read('../argument_lab/registry.json'))['registry'] if registered else []
    force=json.loads(read('force.json'))
    assert len(force)==len(RUNGS)==13
    core=[]
    for line in read('public-terms.txt').splitlines():
        category,question,terms=line.split('|')
        core.extend([t,category,question,'Starter','literal'] for t in terms.split(','))
    for i,(a,b,q) in enumerate(force,1):
        core.extend([t,RUNGS[i-1][0],q,f'Force pair {i:02}','literal'] for t in (a,b))
    for term in ('proves','proof','personal belief','I believe','I know','established','demonstrates','merely'):
        core.append([term,'Commitment','Whose claim is this? Check negation, quotation and evidential support.','Wording review','literal'])
    full=core+json.loads(read('research.json'))+[[r['term'],r['category'],r['question'],r['source'],r['kind']] for r in private]
    lexical=json.dumps(full,ensure_ascii=False).encode()
    (here/'Lexicon.json').write_bytes(lexical)
    digest=hashlib.sha256(lexical).hexdigest()
    # The public page must keep accepting the full private lexicon, so its digest is
    # pinned and changes only when that registry is present.
    pin=here/'lexicon.sha256'
    if registered:pin.write_text(digest+'\n',encoding='utf8')
    else:print('No private registry. Review.html uses the starter and research terms. The public page keeps its pinned lexicon digest.')
    for dest,terms,edition in [('public/index.html',core,'Starter'),('Review.html',full,'Full')]:
        obj={'edition':edition,'terms':terms,'steps':RUNGS,'earlierSteps':[EARLIER],'force':force,'lexDigest':pin.read_text(encoding='utf8').strip() if edition=='Starter' else digest}
        html=read('template.html').replace('/*THEME*/',styles).replace('LICENSES_HERE',markup.escape('\n'.join(licenses))).replace('/*ENGINE*/',read('engine.js')).replace('/*UI*/',read('design.js')+read('force-ui.js')+read('ui.js')).replace('CONFIG_HERE',json.dumps(obj,ensure_ascii=False).replace('<',r'\u003c'))
        (here/dest).parent.mkdir(exist_ok=True)
        (here/dest).write_text(html,encoding='utf8')
        print(dest,len(terms),len({x[0].casefold() for x in terms if x[4]=='literal'}))
if __name__=='__main__':generate()
