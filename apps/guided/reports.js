const printNav=document.createElement('button')
printNav.className='nav-btn'
printNav.dataset.nav='print'
printNav.textContent='Print report'
$('.nav-btn[data-nav=spine]').after(printNav)
const paper=document.createElement('section')
paper.className='view shell hero'
paper.id='view-print'
paper.dataset.view='print'
paper.hidden=true
review.after(paper)
paper.innerHTML=`<div class="kicker">ORBITS / Report kit · 0.2</div><h1>Print report</h1>
<p class="deck">Choose a record. Open the report and select Print / PDF to print every section. Each level starts on a fresh page.</p>
<div class="actions"><button class="btn" data-paper="spine">Current SPINE review</button><button class="btn" data-paper="simulation">Simulation history</button><button class="btn" data-paper="run">Current run</button><button class="btn" id="blankPaper">Blank template</button></div>
<div class="lab"><label>Or load a saved JSON file from Graph, SPINE, Simulation, Run review, Argument review or Independent review<input type="file" id="paperFile" accept=".json"></label>
<output id="ready" aria-live="polite"></output>
<div class="actions" id="formats" hidden><a class="btn primary" target="_blank" rel="noopener" id="previewPaper">Open report →</a><a class="btn" download="ORBITS-report.html" id="savePaper">Save HTML</a><button class="btn" id="kitJSON">Report JSON</button></div></div>`
for(const [id,type] of [['saveTests','simulation'],['saveReview','spine']]){
  $('#'+id).insertAdjacentHTML('afterend','<button class="btn" data-paper="'+type+'">Print report</button>')
}
const oldRenderRun=renderRun
renderRun=function(){
  oldRenderRun()
  $('[data-run-action="export"]').insertAdjacentHTML('afterend','<button class="btn" data-paper="run">Print report</button>')
}
renderRun()
let ticket=0
async function prepare(input){
  const number=++ticket
  $('#formats').hidden=true
  $('#ready').textContent='Preparing report…'
  try{
    const data=JSON.parse(input instanceof File?await input.text():JSON.stringify(input))
    const {result,label}=await toReport(data),c=result.companion
    if(number!==ticket)return
    const html=reportShell.replace('__ORBITS_PAYLOAD__',()=>JSON.stringify(result).replaceAll('<','\\u003c')).replace('ORBITS    /    SPINE','ORBITS    /    '+label)
    const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}))
    $('#previewPaper').href=$('#savePaper').href=url
    $('#kitJSON').onclick=()=>exportRun(result,'ORBITS-report')
    $('#ready').textContent=c.title+' · 13 levels · '+c.unsupported_sections.length+' open notes. Missing answers remain open.'
    $('#formats').hidden=false
    return html
  }catch(e){if(number===ticket)$('#ready').textContent=e instanceof SyntaxError?'This file is not valid JSON.':e.message}
}
// Runs inside the blank page: words that only report an empty record are taken out.
const blankTidy=`{const filler=/^(None recorded|No dependencies recorded|No spans linked|No source spans recorded\\.|Unrecorded|Unknown|Unnamed person|ARG-001 · Proposed|No swapped reading is claimed\\.)$/
const walk=document.createTreeWalker(document.querySelector('main'),NodeFilter.SHOW_TEXT)
while(walk.nextNode())if(filler.test(walk.currentNode.data.trim()))walk.currentNode.data=''
document.querySelector('#open-summary').textContent=''}`
// The same report with nothing filled in: every empty field becomes space to write.
function blankReport(){
  const result=JSON.parse(JSON.stringify(reportTemplate)),c=result.companion
  c.title='Title:'
  c.levels.forEach((l,i)=>{l.questions=[...new Set([spine.levels[i].question,...l.questions])].filter(Boolean);l.record_ids=[]})
  return reportShell.replace('__ORBITS_PAYLOAD__',()=>JSON.stringify(result).replaceAll('<','\\u003c')).replace('</head>','<script>window.BLANK=true<\/script><style id="blank-style">'+blankCss+'</style></head>').replace(/<\/body>(?![\s\S]*<\/body>)/,()=>'<script>'+blankTidy+'<\/script></body>')
}
$('#blankPaper').onclick=()=>{
  ticket++
  const url=URL.createObjectURL(new Blob([blankReport()],{type:'text/html;charset=utf-8'}))
  $('#previewPaper').href=$('#savePaper').href=url
  $('#kitJSON').onclick=()=>exportRun(reportTemplate,'ORBITS-blank')
  $('#ready').textContent='Blank template · 13 levels · nothing filled in'
  $('#formats').hidden=false
}
$('#paperFile').onchange=e=>{if(e.target.files[0])prepare(e.target.files[0]);e.target.value=''}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-paper]')
  if(!t)return
  nav('print')
  prepare({spine:{standard:spine,review:current,verification:'pending'},simulation:{trials},run:RUN}[t.dataset.paper])
})
if(location.hash==='#print')nav('print',false)

// Research Studio opens this page with a saved run. The finished report then takes the page over.
const savedRun=new URLSearchParams(location.search).get('report')
if(savedRun&&location.pathname.startsWith('/guide/')){
  nav('print',false)
  $('#ready').textContent='Opening your scan…'
  fetch('/api/trpc/own.page?input='+encodeURIComponent(JSON.stringify({json:{runId:savedRun,full:true}}))).then(async r=>{
    if(!r.ok)throw Error('This scan could not be opened.')
    const {record,marks,finished}=(await r.json()).result.data.json
    if(!finished)throw Error('The scan is not finished, so there is no report to print yet.')
    const html=await prepare({...record,marks})
    if(html){document.open();document.write(html);document.close()}
  }).catch(e=>{$('#ready').textContent=e.message})
}
