from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import sys
out=Path(sys.argv[1]).resolve()
here=Path(__file__).resolve().parent
for name,files in [('Windows',['Start.cmd','Review.html','Lexicon.json','force.json','desktop.py','README.md','Wording.md','Publish.cmd','wrangler.toml','public/index.html','../argument_lab/corpus.json','../argument_lab/Corpus-LICENSE.txt']),('Cloudflare',['public/index.html'])]:
    dest=out/f'ORBITS-Workbench-{name}.zip'
    with ZipFile(dest,'w',ZIP_DEFLATED) as z:
        for f in files:
            if f=='../argument_lab/corpus.json' and not (here/f).exists():f='../argument_lab/starter/corpus.json'
            p=here/f
            data=p.read_bytes() if p.suffix!='.cmd' else p.read_text().replace('\n','\r\n').encode()
            z.writestr(p.name if name=='Cloudflare' or f.startswith('..') else f,data)
    with ZipFile(dest) as z:
        assert z.testzip() is None
        if name=='Cloudflare':assert z.namelist()==['index.html']
        print(dest,z.namelist())
(out/'ORBITS-Workbench-Review.html').write_bytes((here/'Review.html').read_bytes())
