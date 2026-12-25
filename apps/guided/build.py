from pathlib import Path
import base64, subprocess, tempfile, os, zipfile, json, re
os.chdir(Path(__file__).parent)
def encode(p):
    return base64.b64encode(p.read_bytes()).decode()
s=Path('source.html').read_text()
s=re.sub(r'^.*<link [^\n]*https://fonts[^\n]*$', '', s, flags=re.M)
fonts=Path('../review_loops/fonts')
css=''
for f in fonts.glob('*.woff2'):
    css+=f"@font-face{{font-family:'{f.stem.replace('-',' ').title()}';src:url(data:font/woff2;base64,{encode(f)});font-weight:100 900}}"
s=s.replace('</head>', '<style>'+css+Path('style.css').read_text()+'</style></head>',1)
s=s.replace("location.hash.slice(1)||'ground'", "location.hash.slice(1)||'guided'")
s=s.replace('data-guide-go="guide-foundations">Start at the two axes','data-guide-go="guide-god">Start with God')
s=s.replace('    <button class="nav-btn" data-nav="guided">Guided orders</button>','')
s=s.replace('    <button class="nav-btn on" data-nav="ground">','<button class="nav-btn" data-nav="guided">Guided orders</button><button class="nav-btn" data-nav="simulation">Simulation</button><button class="nav-btn" data-nav="spine">SPINE</button><button class="nav-btn" data-nav="ground">')
s=s.replace('<section class="view" data-view="run"', ''.join(f'<section class="view shell hero" data-view="{v}" id="view-{v}" hidden></section>' for v in ['simulation','spine'])+'<section class="view" data-view="run"')
s=s.replace("function guideStepDetail(){","function choiceText(guideStep,guideBranch){").replace('  return \x60<div class="time">','  return text;\n}\nfunction guideStepDetail(){const s=GUIDED_DATA.agentSteps[guideStep],text=choiceText(guideStep,guideBranch);\n  return \x60<div class="time">')
audio=[]
with tempfile.TemporaryDirectory() as folder:
    txt=Path(folder)/'voice.txt'
    out=txt.with_suffix('.mp3')
    for line in Path('introductions.txt').read_text().splitlines():
        txt.write_text(line)
        subprocess.run(['ffmpeg','-loglevel','error','-y','-f','lavfi','-i',f'flite=textfile={txt}:voice=slt','-b:a','48k',str(out)],check=True)
        audio.append('data:audio/mpeg;base64,'+encode(out))
js='const recordings='+json.dumps(audio)+', spine='+Path('spine.json').read_text()+', audit='+Path('audit.json').read_text()+';\n'
s=s.replace('</body>', '<script>'+js+Path('app.js').read_text()+'</script></body>')
fonts_css=css
shell=Path('shell.html').read_text().replace('</head>','<style>'+fonts_css+Path('paper.css').read_text()+'</style></head>')
shell=shell.replace('<textarea class="source-text"', '<div id="paper-source"></div><textarea class="source-text"').replace('sourceEl.value=c.source_text;', "sourceEl.value=c.source_text;$('#paper-source').textContent=c.source_text;")
shell=shell.replace('<button class="btn" id="export-open"', '<button class="btn" onclick="window.print()">Print / PDF</button><button class="btn" id="export-open"')
shell=shell.replace('<h4>Word, phrase &amp; sentence proposals</h4>${wording}', r"""<div class="${level.wording.some(w=>w.original||w.proposed||w.reason)?'' : 'blank-proposal'}"><h4>Word, phrase &amp; sentence proposals</h4>${wording}</div>""")
extra='const reportShell='+json.dumps(shell).replace('<',r'\u003c')+', reportTemplate='+Path('template.json').read_text()+';\n'
s=s.replace('</body>', '<script>'+extra+Path('reports.js').read_text()+'</script></body>')
Path('index.html').write_text(s)
for target in ['Windows','Cloudflare']:
    with zipfile.ZipFile('/workspace/ORBITS-Print-'+target+'.zip','w',zipfile.ZIP_DEFLATED) as z:
        for p in [Path('index.html'),*fonts.glob('*.txt')]:
            z.write(p,p.name)
        if target=='Windows':
            for f in ['spine.json','audit.json','README.md']:
                z.write(f)
