from pathlib import Path
import json
idx=Path('../paper-analysis/contracts/atom-index.json')
a=json.loads(idx.read_text(encoding='utf8'))
Path('word-catalog.js').write_text('// Generated from '+str(idx)+' by build-word-catalog.py\nwindow.wordCatalog='+json.dumps(a,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
