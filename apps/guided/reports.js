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
<div class="actions"><button class="btn" data-paper="spine">Current SPINE review</button><button class="btn" data-paper="simulation">Simulation history</button><button class="btn" data-paper="run">Current run</button></div>
<div class="lab"><label>Or load a saved SPINE, simulation or run JSON file<input type="file" id="paperFile" accept=".json"></label>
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
    const result=JSON.parse(JSON.stringify(reportTemplate)),c=result.companion
    c.people=[];c.arguments=[]
    c.source_text=JSON.stringify(data,null,2)
    c.levels.forEach((l,i)=>{l.questions=[spine.levels[i].question];l.record_ids=[]})
    const draft=data?.review??data
    if(Array.isArray(draft?.answers)||Array.isArray(data?.levels)){
      if(data.levels) {
        if(data.levels.length!==13||data.levels.some((l,i)=>l.order!==i+1||l.label!==spine.levels[i].label||typeof l.question!=='string'))throw Error('Expected the 13 ordered SPINE levels.')
        draft.questions=data.levels.map(l=>l.question)
        draft.answers=Array(13).fill('')
      }
      if(draft.answers.length!==13||draft.answers.some(a=>typeof a!=='string')||
        (draft.questions&&(!Array.isArray(draft.questions)||draft.questions.length!==13||draft.questions.some(q=>typeof q!=='string'))))throw Error('Expected 13 SPINE answers and questions.')
      c.title=String(draft.argument||'SPINE · Working record')
      c.review.position=spine[['bottom_up','top_down'].includes(draft.direction)?draft.direction:'']||''
      c.levels.forEach((l,i)=>{
        l.answer=draft.answers[i]
        if(draft.questions)l.questions=[draft.questions[i]]
      })
    }else if(Array.isArray(data?.trials)){
      if(!data.trials.length)throw Error('Complete a choice or check a permission first.')
      c.title='Simulation · '+data.trials.length+' recorded actions'
      c.levels[6].answer=data.trials.map((t,i)=>{
        if(![t.agent,t.operation,t.result].every(x=>typeof x==='string'))throw Error('Incomplete simulation entry.')
        return [String(i+1)+'. '+t.agent+' / '+t.operation+' → '+t.result,t.time,t.readout,t.state].filter(Boolean).join('\n')
      }).join('\n\n')
      c.review.unknowns='Model outcomes only. Independent assessment pending.'
    }else if(typeof data?.run_id==='string'&&data.run_id){
      c.title=String(data.source?.title||data.run_id)
      Object.keys(c.lenses).forEach((k,i)=>{const v=data.lenses?.['ORBITS'[i]];if(typeof v==='string')c.lenses[k]=v})
      for(const [index,value] of [[3,data.claims??data.cases],[6,data.readouts],[11,data.lenses],[12,data.verdict]]){
        if(value&&Object.keys(value).length)c.levels[index].answer=JSON.stringify(value,null,2)
      }
    }else throw Error('Choose a SPINE, simulation or ORBITS run JSON export.')
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(c.source_text))
    if(number!==ticket)return
    c.source_hash=Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')
    const html=reportShell.replace('__ORBITS_PAYLOAD__',()=>JSON.stringify(result).replaceAll('<','\\u003c'))
    const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}))
    $('#previewPaper').href=$('#savePaper').href=url
    $('#kitJSON').onclick=()=>exportRun(result,'ORBITS-report')
    $('#ready').textContent=c.title+' · 13 levels · Full input included in Source. Missing answers remain open.'
    $('#formats').hidden=false
  }catch(e){if(number===ticket)$('#ready').textContent=e.message}
}
$('#paperFile').onchange=e=>{if(e.target.files[0])prepare(e.target.files[0]);e.target.value=''}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-paper]')
  if(!t)return
  nav('print')
  prepare({spine:{standard:spine,review:current,verification:'pending'},simulation:{trials},run:RUN}[t.dataset.paper])
})
if(location.hash==='#print')nav('print',false)
