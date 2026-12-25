from server import DATA as d,REG,ROOT
import json,os,shutil
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment
from openpyxl.utils import get_column_letter
from playwright.sync_api import sync_playwright
os.chdir(ROOT)
def js(x):return json.dumps(x,ensure_ascii=False).replace('<',r'\u003c')
html=(ROOT/'template.html').read_text(encoding='utf8').replace('DATA_HERE',js(d)).replace('REG_HERE',js(REG['registry']))
(ROOT/'Report.html').write_text(html,encoding='utf8')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('chromium'))
 page=b.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content(html)
 assert page.locator('#docs details').count()==112,errors
 assert page.locator('#words tbody tr').count()==len(REG['registry'])
 page.locator('#matches button').first.click()
 assert page.locator('#docs details').count()==8
 page.fill('#word','only if');assert page.locator('#words tbody tr').count()>0 and not errors
 page.pdf(path='Report.pdf',prefer_css_page_size=True,print_background=True)
 b.close()
w=Workbook();w.remove(w.active)
def sheet(name,head,rows,widths):
 s=w.create_sheet(name);s.append(head)
 for row in rows:s.append([json.dumps(x,ensure_ascii=False) if isinstance(x,dict) else ' | '.join(map(str,x)) if isinstance(x,list) else x for x in row])
 s.freeze_panes='B2';s.auto_filter.ref=s.dimensions
 for i,c in enumerate(widths,1):s.column_dimensions[get_column_letter(i)].width=c
 for i,row in enumerate(s.rows,1):
  height=1
  for c in row:
   if c.data_type=='f':c.data_type='s'
   c.fill=PatternFill('solid',fgColor='104842' if i==1 else 'EDF5F2' if i%2==0 else 'FFFFFF')
   c.font=Font(name='Calibri',size=11,color='FFFFFF' if i==1 else '183635',bold=i==1)
   c.alignment=Alignment(vertical='top',wrap_text=True)
   height=max(height,1+int(len(str(c.value))*1.18/widths[c.column-1]))
  s.row_dimensions[i].height=min(405,17*height+8)
 s.sheet_properties.pageSetUpPr.fitToPage=True;s.page_setup.orientation='landscape';s.page_setup.fitToWidth=1;s.page_setup.fitToHeight=0;s.print_title_rows='1:1'
sheet('Overview',['Metric','Result'],[('Source',d['credit']),('Retrieval',d['api']),('Scope','Patterns preserve role and directed relation structure only. Unlabeled documents never contribute topic names. Matches are prompts for review. Offsets are zero-based Unicode code points, end excluded. Registry IDs use zero-based JSON position.'),*d['stats'].items(),('Research sources','License notes copied from supplied research, not verified independently.')],[28,105])
sheet('Operators',['ID','Term','Function','Question or guidance','Source','Match','Context','Avoid','Example'],([i,r['term'],r['category'],r['question'],r['source'],r['kind'],*((r['details'].get(k) if isinstance(r['details'],dict) else None) for k in ['allowed_context','forbidden_context','example_safe_rewrite'])] for i,r in enumerate(REG['registry'])),[8,23,27,48,26,15,30,30,44])
sheet('Frequencies',['Term','Texts','Spans','Registry IDs'],([t['term'],t['documents'],t['matches'],t['entries']] for t in d['terms']),[38,12,12,36])
sheet('Structures',['Group','Signature','Texts','Named topics','Topics','Members'],([g['id'],g['signature'],g['count'],len(g['topics']),g['topics'],g['members']] for g in d['groups']),[17,49,11,16,58,36])
docs=d['documents']
sheet('Arguments',['ID','Group','Topic','Stance','Text in segment order','Source'],([a['id'],a['group'],a['topic'],a['stance'],' '.join(a['units'].values()),a['source']] for a in docs),[17,16,29,13,86,45])
sheet('Spans',['ID','Unit','Start','End','Matched','Registry IDs','Exact segment'],([a['id'],u,h['start'],h['end'],h['text'],h['entries'],a['units'][u]] for a in docs for u,hits in a['hits'].items() for h in hits),[17,9,10,10,24,20,85])
sheet('Graph tests',['ID','Group','IDs and order preserved structure','Edit · edge / old / new','Structure changed'],([a['id'],a['group'],a['renaming_preserves'],a['edit'],a['edit_changes']] for a in docs),[20,19,35,35,30])
sheet('Truth tables',['Test','Left','Right','P','Q','Left value','Right value','Equivalent across all four'],([t['name'],t['left'],t['right'],*v.values(),t['equivalent']] for t in d['logic'] for v in t['table']),[28,22,22,10,10,13,13,26])
sheet('Research leads',list(REG['resources'][0]),[list(r.values()) for r in REG['resources']],[25,55,50,55])
sheet('Agent types',REG['agents'][0],REG['agents'][1:],[22]*15)
sheet('Standard arguments',['Form','Variant','Text','Formalization','Valid','Counterexamples','Cues changed rungs','Relations changed rungs'],([t['name'],v['kind'],v['text'],v['formula'],v['valid'],v['counterexamples'],v['changed']['cues'],v['changed']['relations']] for t in d['standards'] for v in t['variants']),[25,16,58,23,12,35,18,18])
sheet('Argument sources',['Name','URL','Integration','Use'],json.loads((ROOT/'sources.json').read_text()),[28,54,50,55])
w.save('Register.xlsx')
