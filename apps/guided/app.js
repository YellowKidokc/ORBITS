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
// The page reads the address before this script runs, so apply a chapter link here.
function openChapter(id){const i=chapters.findIndex(c=>c.id===id);if(i>=0)chapter(i);return i>=0}
if(/^#guide-/.test(location.hash))nav(location.hash.slice(1),false)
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
const store={
  read(key){try{return JSON.parse(localStorage.getItem('orbits-'+key))}catch{return null}},
  write(key,value){try{localStorage.setItem('orbits-'+key,JSON.stringify(value));return true}catch{return false}}
}
const kept=store.read('simulation-v1')
const trials=Array.isArray(kept)?kept.filter(t=>t&&[t.agent,t.operation,t.result].every(x=>typeof x==='string')):[]
const pastRow=(row,i)=>`<p>${i+1} · ${esc(row.agent)} / ${esc(row.operation)} → ${esc(row.result)}</p>`
$('#past').innerHTML=trials.map(pastRow).reverse().join('')
$('#saveTests').disabled=!trials.length
function record(row){
  trials.push({time:new Date().toISOString(),...row})
  $('#saveTests').disabled=false
  $('#past').insertAdjacentHTML('afterbegin',pastRow(row,trials.length-1))
  store.write('simulation-v1',trials)
}
$('#saveTests').onclick=()=>exportRun({trials},'ORBITS-simulation')
// One lookup decides both the matrix panel and the story.
const OUTCOMES={'🟢':'Permitted within scope','🟡':'Held · authority required','🔴':'Prohibited by the model'}
function permission(agent,operation){
  const row=DATA.permissionMatrix.find(r=>r.operation===operation)
  const key=Object.keys(row?.permissions||{}).find(k=>k.replace(/^\d+\. /,'')===agent)
  const mark=row?.permissions[key]
  return {mark,result:OUTCOMES[mark]||'Held · missing rule'}
}
const AUTHORIZED='Proceeds on stated authority · not verified'
let answer=null,authority=''
function advance(i,choice){
  if(i===0){answer=null;authority=''}
  const gate=permission('Person — Self','SELECT')
  if(choice&&gate.mark!=='🟢'&&!(gate.mark==='🟡'&&authority))return
  if(choice)answer=choice
  const step=GUIDED_DATA.agentSteps[i]
  $('#moment').innerHTML=`<div class="kicker">${step.t} / ${step.letter}</div><h2>${step.title}</h2><p>${i<4?step.text:choiceText(i,answer)}</p>`
  const controls=$('#controls')
  controls.replaceChildren()
  const action=(label,fn)=>{
    const b=document.createElement('button')
    b.className='btn primary';b.textContent=label;b.onclick=fn;controls.append(b)
  }
  if(i===3&&gate.mark!=='🟢'&&!authority){
    $('#moment').insertAdjacentHTML('beforeend',`<p role="status">Person — Self / SELECT → ${esc(gate.result)}. The story stops here.</p>`)
    record({agent:'Person — Self',operation:'SELECT',mark:gate.mark,result:gate.result})
    if(gate.mark==='🟡')askAuthority(controls,name=>{authority=name;advance(3)})
  }
  else if(i===3)for(const a of ['gentle','harsh'])action(a+' answer',()=>advance(4,a))
  else if(i<5)action('Next moment →',()=>advance(i+1))
  else {
    record({agent:'Person — Self',operation:'SELECT',result:answer,...(authority&&{authority}),readout:choiceText(4,answer),state:choiceText(5,answer)})
    action('Try the other answer',()=>advance(4,answer==='gentle'?'harsh':'gentle'))
  }
}
function askAuthority(place,then){
  const form=document.createElement('form')
  form.innerHTML='<label>Who or what gives this authority?<input class="input" required></label><button class="btn">Proceed on stated authority</button>'
  form.onsubmit=e=>{e.preventDefault();const name=$('input',form).value.trim();if(name)then(name)}
  place.append(form)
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
  const agent=who.value,operation=what.value,{mark,result}=permission(agent,operation)
  $('#outcome').textContent=agent+' / '+operation+' → '+result
  record({agent,operation,mark,result})
  if(mark==='🟡')askAuthority($('#outcome'),authority=>{
    $('#outcome').textContent=agent+' / '+operation+' → '+AUTHORIZED+' · '+authority
    record({agent,operation,mark,result:AUTHORIZED,authority})
  })
}

const review=$('#view-spine')
review.innerHTML=`<div class="kicker">SPINE / ${spine.source}</div><h1>The Foundation</h1>
<p class="deck">God · the reality itself<br>“God Is” · A0 · one commitment, counted once</p>
<div class="lab"><h2>Three orders</h2>
<p><strong>Grounding ↓</strong> God → Logos → Truth and order → First principles → Logic → Mathematics → Cosmos → Life → Human experience</p>
<p><strong>Discovery ↑</strong> Human experience → Observation → Reason and logic → Patterns and laws → First principles → Ultimate ground → God, if warranted</p>
<p><strong>Argument</strong> Keep the 13 levels in order. Revisit any answer when its grounds change.</p></div>
<div class="lab"><h2>${audit.argument}</h2><p>Worked example · ${audit.source}. This is a draft analysis. Edit any question or answer.</p>
<div class="actions"><button class="btn" id="example">Self-review</button><button class="btn" id="own">Your argument</button><button class="btn" id="standard">Original JSON</button><button class="btn" id="openReview">Open saved review</button><button class="btn" id="startOver">Start over</button><input type="file" id="reviewFile" accept=".json" hidden></div>
<output id="kept" aria-live="polite"></output>
<div id="sheet"></div><div class="actions"><button class="btn primary" id="saveReview">Download review · JSON</button><button class="btn" data-nav="simulation">Return to simulation</button></div></div>`
const blank=()=>({argument:'',direction:'bottom_up',answers:spine.levels.map(()=>'')})
const example=JSON.stringify(audit)
// Returns a clean draft, or says what is wrong with the file.
function readDraft(data){
  const d=data?.review??data
  if(!Array.isArray(d?.answers)||d.answers.length!==13||d.answers.some(a=>typeof a!=='string'))throw Error('Choose a SPINE review with 13 answers.')
  if(d.questions!==undefined&&(!Array.isArray(d.questions)||d.questions.length!==13||d.questions.some(q=>typeof q!=='string')))throw Error('This review does not hold 13 questions.')
  if(!['bottom_up','top_down'].includes(d.direction??'bottom_up'))throw Error('Unknown direction.')
  const draft=JSON.parse(JSON.stringify(d))
  draft.argument=String(d.argument??'');draft.direction??='bottom_up'
  draft.changes=mergeChanges(Array.isArray(d.changes)?d.changes:[])
  draft.recheck=Array.isArray(d.recheck)&&d.recheck.length===13?d.recheck.map(x=>typeof x==='string'?x:''):undefined
  if(!draft.recheck)delete draft.recheck
  return draft
}
// Older files hold one record per keystroke. Join runs where each step continues the last.
function mergeChanges(list){
  const out=[]
  for(const c of list){
    const last=out.at(-1)
    if(last&&c&&last.field===c.field&&last.level===c.level&&last.after===c.before&&!c.started){
      last.started??=last.time;last.after=c.after;last.time=c.time;last.joined=(last.joined||1)+1
    }else out.push({...c})
  }
  return out
}
const drafts=[JSON.parse(example),blank()]
const saved=store.read('spine-v1')
if(saved)[0,1].forEach(i=>{try{drafts[i]=readDraft(saved.drafts[i])}catch{}})
let current,editing=null,unsaved=false
function keep(){
  unsaved=!store.write('spine-v1',{drafts,shown:drafts.indexOf(current)})
  $('#kept').textContent=unsaved?'This browser is not keeping your work. Download the JSON before closing.':'Kept in this browser. Download the JSON to move it or back it up.'
}
addEventListener('beforeunload',e=>{if(unsaved)e.preventDefault()})
// The browser keeps one copy, so a second tab would overwrite this one.
addEventListener('storage',e=>{if(e.key==='orbits-spine-v1')$('#kept').textContent='SPINE changed in another tab. Download this version before you reload.'})
const peers=[8,9,10]
// A changed level sends every later answer back for a fresh look. Peers do not depend on each other.
function reopen(i){
  current.answers.forEach((a,j)=>{if(j>i&&a.trim()&&!(peers.includes(i)&&peers.includes(j)))current.recheck[j]=spine.levels[i].label+' changed'})
}
function edit(index){
  editing=null
  current=drafts[index]
  const title=$('h2',review.querySelectorAll('.lab')[1])
  title.textContent=index?'Your argument':audit.argument
  title.nextElementSibling.textContent=(index?'Begin with what the participants grant.':'Worked example · '+audit.source+'. This is a draft analysis.')+' Edit any question or answer.'
  current.questions??=spine.levels.map(l=>l.question)
  current.changes??=[]
  current.recheck??=spine.levels.map(()=>'')
  const sheet=$('#sheet')
  sheet.innerHTML=`<label>Argument<input class="input" id="subject" value="${esc(current.argument)}"></label>
  <label>Direction<select class="select" id="direction"><option value="bottom_up">↑ Bottom up</option><option value="top_down">↓ Top down</option></select></label>
  <p id="premise">${spine[current.direction]}</p><br>`+spine.levels.map(({order,label},i)=>`
  ${order===9?'<div class="kicker">Three parallel tests</div><div class="split">':''}
  <details ${i===0?'open':''}><summary><b>${String(order).padStart(2,'0')}</b>　${label}</summary>
  <label>Question<textarea class="input" data-field="questions" data-i="${i}">${esc(current.questions[i])}</textarea></label>
  <label>Response<textarea class="input" rows="5" data-field="answers" data-i="${i}">${esc(current.answers[i])}</textarea></label><p class="recheck" data-recheck="${i}" hidden><span></span> <button class="btn small" type="button" data-holds="${i}">Still holds</button></p></details>
  ${order===11?'</div>':''}`).join('')+'<output id="progress"></output><output id="guard"></output>'
  $('#direction').value=current.direction
  function progress(){
    const gaps=spine.levels.filter((l,i)=>!current.answers[i].trim()||!current.questions[i].trim())
    const again=spine.levels.filter((l,i)=>current.recheck[i])
    $('#progress').textContent=[gaps.length?'Open entries · '+gaps.map(l=>l.label).join(', '):'',again.length?'Recheck · '+again.map(l=>l.label).join(', '):''].filter(Boolean).join(' — ')||'All entries filled · independent verification pending'
    for(const p of sheet.querySelectorAll('[data-recheck]')){const why=current.recheck[p.dataset.recheck];p.hidden=!why;$('span',p).textContent=why+'. Does this answer still stand?'}
    const early=current.direction==='bottom_up'?spine.levels.filter((l,i)=>i<12&&assumesA0(current.answers[i])):[]
    $('#guard').textContent=early.length?'Bottom up · “God Is” already appears at '+early.map(l=>l.label).join(', ')+'. Check that the conclusion is not being assumed.':''
  }
  sheet.oninput=({target:t})=>{
    const field=t.dataset.field||({subject:'argument',direction:'direction'})[t.id]
    if(!field)return
    const obj=t.dataset.field?current[field]:current,key=t.dataset.i??field
    const time=new Date().toISOString(),level=t.dataset.field?Number(key)+1:null
    // One visit to a field is one change, however many keys it takes.
    if(editing&&editing.field===field&&editing.level===level){editing.after=t.value;editing.time=time}
    else{editing={time,started:time,field,level,before:obj[key],after:t.value};current.changes.push(editing)}
    obj[key]=t.value
    if(field==='answers'){current.recheck[key]='';if(t.value.trim()!==editing.before.trim())reopen(Number(key))}
    $('#premise').textContent=spine[current.direction]
    progress();keep()
  }
  sheet.onfocusout=()=>{
    if(!editing)return
    if(editing.before===editing.after)current.changes.splice(current.changes.indexOf(editing),1)
    editing=null;keep()
  }
  sheet.onclick=e=>{
    const i=e.target.dataset.holds
    if(i===undefined)return
    current.changes.push({time:new Date().toISOString(),field:'recheck',level:Number(i)+1,before:current.recheck[i],after:'Still holds'})
    current.recheck[i]=''
    progress();keep()
  }
  progress()
}
const assumesA0=text=>/\bgod\s+(is|exists)\b/i.test(text)
$('#openReview').onclick=()=>$('#reviewFile').click()
$('#reviewFile').onchange=async e=>{
  const file=e.target.files[0]
  try{
    if(!file)return
    const draft=readDraft(JSON.parse(await file.text())),mine=drafts[1]
    if((mine.argument.trim()||mine.answers.some(a=>a.trim()))&&!confirm('Replace Your argument with this file? Download the current version first to keep it.'))return
    drafts[1]=draft;edit(1);keep()
  }catch(err){$('#kept').textContent='Could not open this file. '+(err instanceof SyntaxError?'It is not valid JSON.':err.message)}
  finally{e.target.value=''}
}
$('#startOver').onclick=()=>{
  const i=drafts.indexOf(current)
  if(!confirm(i?'Clear Your argument, including its history?':'Restore the original self-review and remove your edits?'))return
  drafts[i]=i?blank():JSON.parse(example)
  edit(i);keep()
}
$('#example').onclick=()=>{edit(0);keep()}
$('#own').onclick=()=>{edit(1);keep()}
$('#standard').onclick=()=>exportRun(spine,'SPINE')
$('#saveReview').onclick=()=>exportRun({standard:spine,review:current,verification:'pending'},'SPINE-review')
edit(saved?.shown===1?1:0)
