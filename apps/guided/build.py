"""Build the standalone workbench. source.html and shell.html stay as supplied; changes are applied here.

python build.py                      write index.html, reusing the recorded introductions
python build.py --audio              record the introductions again (FFmpeg with flite)
python build.py --packages FOLDER    also write the Windows and Cloudflare ZIP files
"""
import argparse, base64, json, re, subprocess, sys, tempfile, zipfile
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.append(str(here.parent/'bits'))
import bits
args=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
args.add_argument('--audio',action='store_true')
args.add_argument('--packages',type=Path)
args=args.parse_args()
def read(name): return (here/name).read_text(encoding='utf-8')
def encode(p): return base64.b64encode(p.read_bytes()).decode()
def swap(text,old,new):
    assert text.count(old)==1,('Expected one match',text.count(old),old[:80])
    return text.replace(old,new)
s=read('source.html')
# No page, including the embedded One ground page, may load fonts from the network.
s=re.sub(r'^.*<link [^\n]*https://fonts[^\n]*$','',s,flags=re.M)
s=re.sub(r'&lt;link (?:(?!&gt;).)*https://fonts(?:(?!&gt;).)*&gt;','',s,flags=re.S)
assert 'https://fonts' not in s
fonts=(here/'../review_loops/fonts').resolve()
css=''
for f in sorted(fonts.glob('*.woff2')):
    css+=f"@font-face{{font-family:'{f.stem.replace('-',' ').title()}';src:url(data:font/woff2;base64,{encode(f)});font-weight:100 900}}"
s=s.replace('</head>','<style>'+css+read('style.css')+'</style></head>',1)
s=s.replace("location.hash.slice(1)||'ground'","location.hash.slice(1)||'guided'")
# Links to a chapter open that chapter. Unknown addresses open the first page.
s=swap(s,"function nav(view,updateHash=true){if(!$('#view-'+view))view='overview';",
    "function nav(view,updateHash=true){if(/^guide-/.test(view)&&typeof openChapter==='function'&&openChapter(view))view='guided';if(!$('#view-'+view))view='guided';")
# A failed import leaves the loaded run in place.
s=swap(s,"  RUN=parsed;renderRun();toast(`Loaded ${parsed.run_id}`)",
    "  const before=RUN;RUN=parsed;try{renderRun()}catch(e){RUN=before;renderRun();throw e}toast(`Loaded ${parsed.run_id}`)")
s=swap(s,'''    const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(parsed.source.text));
    const hash=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,"0")).join("");''','    const hash=await digestText(parsed.source.text);')
s=s.replace('data-guide-go="guide-foundations">Start at the two axes','data-guide-go="guide-god">Start with God')
s=s.replace('    <button class="nav-btn" data-nav="guided">Guided orders</button>','')
s=s.replace('    <button class="nav-btn on" data-nav="ground">','<button class="nav-btn" data-nav="guided">Guided orders</button><button class="nav-btn" data-nav="simulation">Simulation</button><button class="nav-btn" data-nav="spine">SPINE</button><button class="nav-btn" data-nav="ground">')
s=s.replace('<section class="view" data-view="run"',''.join(f'<section class="view shell hero" data-view="{v}" id="view-{v}" hidden></section>' for v in ['simulation','spine'])+'<section class="view" data-view="run"')
s=s.replace("function guideStepDetail(){","function choiceText(guideStep,guideBranch){").replace('  return `<div class="time">','  return text;\n}\nfunction guideStepDetail(){const s=GUIDED_DATA.agentSteps[guideStep],text=choiceText(guideStep,guideBranch);\n  return `<div class="time">')
if args.audio:
    audio=[]
    with tempfile.TemporaryDirectory() as folder:
        txt=Path(folder)/'voice.txt'
        out=txt.with_suffix('.mp3')
        for line in read('introductions.txt').splitlines():
            txt.write_text(line,encoding='utf-8')
            subprocess.run(['ffmpeg','-loglevel','error','-y','-f','lavfi','-i',f'flite=textfile={txt}:voice=slt','-b:a','48k',str(out)],check=True)
            audio.append('data:audio/mpeg;base64,'+encode(out))
else:
    audio=json.loads(re.search(r'const recordings=(\[.*?\]), spine=',read('index.html'))[1])
assert len(audio)==len(read('introductions.txt').splitlines())==6
js='const recordings='+json.dumps(audio)+', spine='+read('spine.json')+', audit='+read('audit.json')+', BITS='+json.dumps(bits.load(),ensure_ascii=False,separators=(',',':'))+', PILOT='+read('pilot.json')+', AXIOM_PILOT='+read('axioms.json')+';\n'
helpers=read('sha256.js')+read('validate.js')
s=s.replace('</body>','<script>'+js.replace('</','<\\/')+helpers+read('bits.js')+read('graph.js')+read('convert.js')+read('app.js')+'</script></body>')
shell=read('shell.html').replace('</head>','<style>'+css+read('paper.css')+read('argmap.css')+read('cover.css')+'</style></head>')
shell=swap(shell,'<textarea class="source-text"','<div id="paper-source"></div><textarea class="source-text"')
shell=swap(shell,'sourceEl.value=c.source_text;',"sourceEl.value=c.source_text;$('#paper-source').textContent=c.source_text;")
shell=swap(shell,'<button class="btn" id="export-open"','<button class="btn" onclick="window.print()">Print / PDF</button><button class="btn" id="export-open"')
shell=swap(shell,'<h4>Word, phrase &amp; sentence proposals</h4>${wording}',r"""<div class="${level.wording.some(w=>w.original||w.proposed||w.reason)?'' : 'blank-proposal'}"><h4>Word, phrase &amp; sentence proposals</h4>${wording}</div>""")
# Blank template rows are not wording records.
shell=swap(shell,'n+level.wording.length','n+level.wording.filter(w=>w.original||w.proposed||w.reason).length')
# A group with nothing in it says so once, by name. A partly filled group still shows every blank.
shell=swap(shell,"const dl=(entries)=>`<dl>","const dl=(entries)=>!window.BLANK&&entries.every(([,value])=>!String(value??'').trim())?`<p class=\"none-recorded\">Not recorded: ${entries.map(([key])=>esc(key.toLowerCase())).join(', ')}.</p>`:`<dl>")
shell=swap(shell,"`${argument.argument_id}: Toulmin warrant missing`","`Toulmin warrant missing for “${argument.claim||argument.argument_id}”`")
# The full list of open slots prints in Review. Earlier pages show the first six and the count.
shell=swap(shell,"$('#level-alerts').innerHTML=openNotices()","$('#level-alerts').innerHTML=openNotices(6)")
shell=swap(shell,"$('#argument-alerts').innerHTML=openNotices()","$('#argument-alerts').innerHTML=openNotices(6)")
shell=swap(shell,'No unsupported slots recorded.</strong>','No open slots recorded.</strong>')
shell=swap(shell,"async function sha256(text){const bytes=new TextEncoder().encode(text);const digest=await crypto.subtle.digest('SHA-256',bytes);return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');}",helpers+'const reportSchema='+json.dumps(json.loads(read('schema.json')),separators=(',',':'))+';\nconst sha256=digestText;')
shell=swap(shell,"  const c=candidate.companion;if(!c||",r"""  const problems=schemaErrors(candidate,reportSchema,reportSchema);
  if(problems.length)throw new Error(problems.slice(0,4).join('. ')+(problems.length>4?'. '+(problems.length-4)+' more.':'.'));
  const seal=sealOf(candidate.companion);if(seal&&seal!==await recordHash(candidate.companion))throw new Error('The answers or records changed after this file was exported. Remove the REPORT-FINGERPRINT line from change_log to load an intentional edit.');
  const c=candidate.companion;if(!c||""")
shell=swap(shell,"No argument records supplied. No inference is added by the shell.');\n}","No argument records supplied. No inference is added by the shell.');\n  drawArguments();\n}\n"+read('prose.js')+read('argmap.js')+read('cover.js'))
shell=swap(shell,'<div class="argument-top"><div><h3>','<div class="argument-top">${bigId(argument.argument_id)}<div class="argument-title"><h3>')
assert shell.count("$$('details.level')")==3
shell=shell.replace("$$('details.level')","$$('details.level,details.arg-fold')")
shell=swap(shell,"'Standalone demo'","'Standalone report'")
shell=shell.replace('unsupported slot','open item')
shell=swap(shell,'renderTraceability(); renderReview();\n}','renderTraceability(); renderReview(); tidyReport(); drawCover();\n}')
shell=swap(shell,"<span>${shown(value,'Left blank — not inferred')}</span>","${window.BLANK?`<span>${shown(value)}</span>`:prose(value,'Left blank — not inferred')}")
shell=swap(shell,"<h4>Answer at this level</h4><p>${shown(level.answer,'Unsupported — no answer recorded')}</p>","<h4>Answer at this level</h4>${window.BLANK?`<p>${shown(level.answer)}</p>`:prose(level.answer,'Unsupported — no answer recorded')}")
# The report's own Import button takes files from every ORBITS app, not only Kimi's format.
converter='const toReport=(()=>{const spine='+read('spine.json')+',BITS='+json.dumps(bits.load(),ensure_ascii=False,separators=(',',':'))+',reportTemplate='+read('template.json')+',reportSchemaFor=reportSchema;\n'+read('bits.js')+read('graph.js')+read('convert.js')+'return toReport})();\n'
shell=swap(shell,"let jsonMode='export';",converter.replace('</','<\\/')+"let jsonMode='export';")
shell=swap(shell,"const candidate=JSON.parse($('#json-text').value);",r'''let candidate=JSON.parse($('#json-text').value);if(!/^orbits-(integrated|companion)[/]/.test(candidate?.version)){const made=await toReport(candidate);candidate=made.result;$('#import-label')?.remove();document.head.insertAdjacentHTML('beforeend','<style id="import-label">@page{@bottom-left{content:"ORBITS    /    '+made.label+'"}}</style>');}''')
shell=swap(shell,"selectedPerson=0;selectionState={start:0,end:0,mode:''};renderAll();loadCarry();closeJson()","window.BLANK=false;$('#blank-style')?.remove();selectedPerson=0;selectionState={start:0,end:0,mode:''};renderAll();loadCarry();closeJson()")
shell=swap(shell,'Paste an integrated/0.2 envelope or choose a JSON file.','Choose a JSON file saved from any ORBITS app, or paste its text.')
extra='const reportSchemaFor='+json.dumps(json.loads(read('schema.json')),separators=(',',':'))+', reportShell='+json.dumps(shell).replace('<',r'\u003c')+', blankCss='+json.dumps(read('blank.css'))+', reportTemplate='+read('template.json')+';\n'
s=s.replace('</body>','<script>'+extra+read('reports.js')+read('import.js')+read('graphview.js')+'</script></body>')
(here/'index.html').write_text(s,encoding='utf-8')
if args.packages:
    args.packages.mkdir(parents=True,exist_ok=True)
    for target in ['Windows','Cloudflare']:
        with zipfile.ZipFile(args.packages/f'ORBITS-Print-{target}.zip','w',zipfile.ZIP_DEFLATED) as z:
            for p in [here/'index.html',*sorted(fonts.glob('*.txt'))]:
                z.write(p,p.name)
            if target=='Windows':
                for f in ['spine.json','audit.json','README.md']:
                    z.write(here/f,f)
