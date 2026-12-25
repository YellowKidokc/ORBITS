const chapters=$$('.g-chapter'), rail=$$('.g-rail button')
const strip=$('.g-order-strip')
strip.insertAdjacentHTML('beforeend','<div class="g-order-cell"><span class="num">06 · WHAT REMAINS</span><h3>Held + Open</h3><p>Review the open questions before testing a choice.</p><b>Next → Simulation</b></div>')
function silence(){for(const a of $$('audio'))a.pause()}
function chapter(i){
  silence()
  chapters.forEach((c,j)=>{c.hidden=i!==j;rail[j].classList.toggle('active',i===j)})
}
chapters.forEach((c,i)=>{
  const card=$$('.g-order-cell')[i]
  card.tabIndex=0
  card.setAttribute('role','button')
  card.dataset.guideGo=c.id
  card.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();card.click()}}
  $('.g-chapter-head',c).insertAdjacentHTML('afterend',`<div class="actions"><span class="eyebrow">Listen · introduction</span><audio aria-label="Chapter ${i+1} introduction" controls preload="metadata" src="${recordings[i]}"></audio></div>`)
  c.insertAdjacentHTML('beforeend',`<div class="actions">${i?`<button class="btn" data-guide-go="${chapters[i-1].id}">← Previous</button>`:''}${i<5?`<button class="btn primary" data-guide-go="${chapters[i+1].id}">Next · ${$('h3',$$('.g-order-cell')[i+1]).textContent} →</button>`:'<button class="btn primary" data-nav="simulation">Enter simulation →</button>'}</div>`)
})
chapter(0)
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-guide-go],[data-nav]')
  if(!t)return
  if(t.dataset.nav)silence()
  const i=chapters.findIndex(c=>c.id===t.dataset.guideGo)
  if(i>=0)chapter(i)
  if(t.dataset.guideLetter){
    const [,title,body]=GUIDED_DATA.humanLetters.find(x=>x[0]===t.dataset.guideLetter)
    $('#guide-agent-letters').innerHTML=`<strong>${esc(title)}</strong><p>${esc(body)}</p>`
  }
},true)
window.addEventListener('popstate',silence)

const sim=$('#view-simulation')
sim.innerHTML=`<div class="kicker">ORBITS / Simulation</div><h1>One word.<br>Two answers.</h1>
<p class="deck">A man hears a harsh word. Follow the six moments and choose his answer. The consequences reflect the working model.</p>
<div class="lab"><div id="moment" aria-live="polite"></div><div class="actions" id="controls"></div>
<button class="btn small" id="restart">Restart choice</button></div>
<div class="lab"><div class="kicker">Permission matrix · 9 × 12</div><h2>Who can do what?</h2>
<p>Test a role against an operation. These are local model rules. The AI role does not call a service.</p>
<div class="split"><label>Agent<select class="select" id="who">${DATA.permissionAgents.map(a=>`<option>${esc(a.agent)}</option>`).join('')}</select></label>
<label>Operation<select class="select" id="what">${DATA.permissionMatrix.map(r=>`<option>${r.operation}</option>`).join('')}</select></label></div>
<p id="description"></p><div class="actions"><button class="btn primary" id="testRole">Check permission</button><button class="btn" id="saveTests" disabled>Download history · JSON</button></div>
<output id="outcome"></output><details><summary>Session history</summary><div id="past"></div></details></div>
<div class="actions"><button class="btn" data-nav="guided">← Guided orders</button><button class="btn primary" data-nav="spine">Examine SPINE →</button></div>`
const trials=[]
function record(row){
  trials.push({time:new Date().toISOString(),...row})
  $('#saveTests').disabled=false
  $('#past').insertAdjacentHTML('afterbegin',`<p>${trials.length} · ${esc(row.agent)} / ${esc(row.operation)} → ${esc(row.result)}</p>`)
}
$('#saveTests').onclick=()=>exportRun({trials},'ORBITS-simulation')
let answer=null
function advance(i,choice){
  if(i===0)answer=null
  if(choice)answer=choice
  const step=GUIDED_DATA.agentSteps[i]
  $('#moment').innerHTML=`<div class="kicker">${step.t} / ${step.letter}</div><h2>${step.title}</h2><p>${i<4?step.text:choiceText(i,answer)}</p>`
  const controls=$('#controls')
  controls.replaceChildren()
  const action=(label,fn)=>{
    const b=document.createElement('button')
    b.className='btn primary';b.textContent=label;b.onclick=fn;controls.append(b)
  }
  if(i===3)for(const a of ['gentle','harsh'])action(a+' answer',()=>advance(4,a))
  else if(i<5)action('Next moment →',()=>advance(i+1))
  else {
    record({agent:'Person — Self',operation:'SELECT',result:answer,readout:choiceText(4,answer),state:choiceText(5,answer)})
    action('Try the other answer',()=>advance(4,answer==='gentle'?'harsh':'gentle'))
  }
}
$('#restart').onclick=()=>advance(0)
advance(0)
const who=$('#who'),what=$('#what')
who.value='Person — Self';what.value='SELECT'
function describe(){
  $('#outcome').textContent=''
  const role=DATA.permissionAgents[who.selectedIndex]
  $('#description').textContent=role.description+' · '+operationRows().find(r=>r[1]===what.value)[3]
}
who.onchange=what.onchange=describe
describe()
$('#testRole').onclick=()=>{
  const row=DATA.permissionMatrix.find(r=>r.operation===what.value)
  const key=Object.keys(row.permissions).find(k=>k.replace(/^\d+\. /,'')===who.value)
  const mark=row.permissions[key]
  const result=({'🟢':'Permitted within scope','🟡':'Held · authority required','🔴':'Prohibited by the model'})[mark]||'Held · missing rule'
  $('#outcome').textContent=who.value+' / '+what.value+' → '+result
  record({agent:who.value,operation:what.value,mark,result})
}

const review=$('#view-spine')
review.innerHTML=`<div class="kicker">SPINE / ${spine.source}</div><h1>The Foundation</h1>
<p class="deck">God · the reality itself<br>“God Is” · A0 · one commitment, counted once</p>
<div class="lab"><h2>Three orders</h2>
<p><strong>Grounding ↓</strong> God → Logos → Truth and order → First principles → Logic → Mathematics → Cosmos → Life → Human experience</p>
<p><strong>Discovery ↑</strong> Human experience → Observation → Reason and logic → Patterns and laws → First principles → Ultimate ground → God, if warranted</p>
<p><strong>Argument</strong> Keep the 13 levels in order. Revisit any answer when its grounds change.</p></div>
<div class="lab"><h2>${audit.argument}</h2><p>Worked example · ${audit.source}. This is a draft analysis. Edit any question or answer. Download before closing this page.</p>
<div class="actions"><button class="btn" id="example">Self-review</button><button class="btn" id="own">Your argument</button><button class="btn" id="standard">Original JSON</button></div>
<div id="sheet"></div><div class="actions"><button class="btn primary" id="saveReview">Download review · JSON</button><button class="btn" data-nav="simulation">Return to simulation</button></div></div>`
const drafts=[audit,{argument:'',direction:'bottom_up',answers:spine.levels.map(()=>'')}]
let current
function edit(index){
  current=drafts[index]
  const title=$('h2',review.querySelectorAll('.lab')[1])
  title.textContent=index?'Your argument':audit.argument
  title.nextElementSibling.textContent=(index?'Begin with what the participants grant.':'Worked example · '+audit.source+'. This is a draft analysis.')+' Edit any question or answer. Download before closing this page.' 
  current.questions??=spine.levels.map(l=>l.question)
  current.changes??=[]
  const sheet=$('#sheet')
  sheet.innerHTML=`<label>Argument<input class="input" id="subject" value="${esc(current.argument)}"></label>
  <label>Direction<select class="select" id="direction"><option value="bottom_up">↑ Bottom up</option><option value="top_down">↓ Top down</option></select></label>
  <p id="premise">${spine[current.direction]}</p><br>`+spine.levels.map(({order,label},i)=>`
  ${order===9?'<div class="kicker">Three parallel tests</div><div class="split">':''}
  <details ${i===0?'open':''}><summary><b>${String(order).padStart(2,'0')}</b>　${label}</summary>
  <label>Question<textarea class="input" data-field="questions" data-i="${i}">${esc(current.questions[i])}</textarea></label>
  <label>Response<textarea class="input" rows="5" data-field="answers" data-i="${i}">${esc(current.answers[i])}</textarea></label></details>
  ${order===11?'</div>':''}`).join('')+'<output id="progress"></output>'
  $('#direction').value=current.direction
  function progress(){
    const gaps=spine.levels.filter((l,i)=>!current.answers[i].trim()||!current.questions[i].trim())
    $('#progress').textContent=gaps.length?'Open entries · '+gaps.map(l=>l.label).join(', '):'All entries filled · independent verification pending'
  }
  sheet.oninput=({target:t})=>{
    const field=t.dataset.field||({subject:'argument',direction:'direction'})[t.id]
    if(!field)return
    const obj=t.dataset.field?current[field]:current,key=t.dataset.i??field
    current.changes.push({time:new Date().toISOString(),field,level:t.dataset.field?Number(key)+1:null,before:obj[key],after:t.value})
    obj[key]=t.value
    $('#premise').textContent=spine[current.direction]
    progress()
  }
  progress()
}
$('#example').onclick=()=>edit(0)
$('#own').onclick=()=>edit(1)
$('#standard').onclick=()=>exportRun(spine,'SPINE')
$('#saveReview').onclick=()=>exportRun({standard:spine,review:current,verification:'pending'},'SPINE-review')
edit(0)
