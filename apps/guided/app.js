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
// The graph is kept in this browser. Another tab may have added to it, so merge before writing.
const graph=emptyGraph()
let graphUnsaved=false
{
  const old=store.read('graph-v1')
  if(old)try{mergeGraph(graph,old)}catch{store.write('graph-unreadable',old)}
}
function saveGraph(replace){
  const disk=replace?null:store.read('graph-v1')
  if(disk)try{mergeGraph(graph,disk)}catch{}
  graphUnsaved=!store.write('graph-v1',graph)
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
  graph.events.push({id:newId('E'),time:trials.at(-1).time,kind:'Simulation',text:row.agent+' / '+row.operation+' → '+row.result+(row.authority?' · authority stated: '+row.authority:'')})
  saveGraph()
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
const SAFE=/^[\w.:-]+$/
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
  const thirteen=x=>Array.isArray(x)&&x.length===13&&x.every(v=>typeof v==='string')
  draft.bit=d.bit??defaultBit
  if(bitProblem(draft.bit)||draft.bit.kind!=='questions')throw Error('This review names a question set that does not fit the 13 levels.')
  draft.findings=thirteen(d.findings)?d.findings.map(x=>FINDINGS.includes(x)?x:''):spine.levels.map(()=>'')
  draft.logged=thirteen(d.logged)?d.logged.map(x=>SAFE.test(x)?x:''):spine.levels.map(()=>'')
  for(const k of ['case','lane'])if(!SAFE.test(d[k]??''))delete draft[k]
  draft.reviewer=String(d.reviewer??'');draft.note=String(d.note??'')
  draft.shelf={}
  for(const s of Object.values(d.shelf||{})){
    if(bitProblem(s?.bit)||![s.questions,s.answers,s.findings,s.recheck,s.logged].every(thirteen))throw Error('One stored question set in this review is incomplete.')
    draft.shelf[s.bit.digest]=JSON.parse(JSON.stringify(s))
  }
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
const drafts=[readDraft(JSON.parse(example)),readDraft(blank())],others={}
const saved=store.read('spine-v1')
if(saved)[0,1].forEach(i=>{try{drafts[i]=readDraft(saved.drafts[i])}catch{}})
for(const [id,d] of Object.entries(saved?.others||{}))try{others[id]=readDraft(d)}catch{}
let current,editing=null,finish=()=>{},unsaved=false
function keep(){
  unsaved=!store.write('spine-v1',{drafts,shown:drafts.indexOf(current),others})
  $('#kept').textContent=unsaved||graphUnsaved?'This browser is not keeping your work. Download the JSON before closing.':'Kept in this browser. Download the JSON to move it or back it up.'
}
addEventListener('beforeunload',e=>{if(unsaved||graphUnsaved)e.preventDefault()})
// The browser keeps one copy, so a second tab would overwrite this one.
addEventListener('storage',e=>{if(e.key==='orbits-spine-v1')$('#kept').textContent='SPINE changed in another tab. Download this version before you reload.'})
// Send a draft's answers to the graph. Unchanged answers are not logged twice.
function logDraft(g,d,confirm=-1){
  const parts=[d,...Object.values(d.shelf||{}).filter(s=>s.bit.digest!==d.bit.digest)]
  if(!parts.some(p=>p.answers.some(a=>a.trim())||p.logged.some(Boolean)))return
  const c=byId(g.cases,d.case)||addCase(g,{claim:d.argument,id:d.case})
  d.case=c.id;d.lane??=newId('W')
  if(d.argument.trim())reword(g,c,d.argument)
  for(const p of parts)p.answers.forEach((answer,i)=>{
    const old=byId(g.readings,p.logged[i]),question=p.questions[i],status=answer.trim()?p.findings[i]:'Withdrawn'
    const sure=p===d&&i===confirm
    if(!old&&!answer.trim()||old&&!sure&&old.answer===answer&&old.status===status&&old.question===question)return
    useBit(g,p.bit)
    const r=addReading(g,{id:!old&&p.logged[i]||undefined,case:c.id,level:i+1,bit:p.bit.digest,question,edited:question!==questionsOf(p.bit)[i],
      lane:d.lane,kind:d.kind==='AI'?'AI':'Person',reader:d.reviewer.trim()||'Reviewer not named',answer,status:p.findings[i],direction:d.direction,confirm:sure,reason:sure?'Still holds':d.note})
    if(r)p.logged[i]=r.id
  })
}
// The untouched worked example stays out of the graph.
const logAll=confirm=>{for(const d of [drafts[0].changes?.length?drafts[0]:null,drafts[1]])if(d)logDraft(graph,d,d===current?confirm:-1);saveGraph()}
addEventListener('pagehide',()=>{logAll();keep()})
const peers=[8,9,10]
// A changed level sends every later answer back for a fresh look. Peers do not depend on each other.
function reopen(i){
  current.answers.forEach((a,j)=>{if(j>i&&a.trim()&&!(peers.includes(i)&&peers.includes(j)))current.recheck[j]=spine.levels[i].label+' changed'})
}
$('#sheet').addEventListener('focusout',()=>finish())
function edit(index){
  editing=null
  current=drafts[index]
  const title=$('h2',review.querySelectorAll('.lab')[1])
  title.textContent=index?'Your argument':audit.argument
  title.nextElementSibling.textContent=(index?'Begin with what the participants grant.':'Worked example · '+audit.source+'. This is a draft analysis.')+' Edit any question or answer.'
  current.questions??=questionsOf(current.bit)
  current.changes??=[]
  current.recheck??=spine.levels.map(()=>'')
  const sheet=$('#sheet')
  const home=byId(graph.cases,current.case),paperOf=home&&byId(graph.sources,home.source)
  sheet.innerHTML=`<div class="split"><label>Question set<select class="select" id="bit">${setsFor(current).map(b=>`<option value="${esc(b.digest)}">${esc(bitName(b))}</option>`).join('')}</select></label>
  <label>Your name<input class="input" id="reviewer" value="${esc(current.reviewer)}" placeholder="Shown beside each answer"></label></div>
  <p id="bitnote">${esc(current.bit.note||'')} The 13 levels stay the same. Answers to each set are kept separately.</p>
  <div class="actions"><button class="btn small" type="button" id="wordCheck">Check words</button><button class="btn small" type="button" id="loadBit">Load a question set</button><button class="btn small" type="button" id="saveBit">Download this set</button><button class="btn small" type="button" data-nav="graph">See it in the graph →</button><input type="file" id="bitFile" accept=".json" hidden></div><output id="bitSays"></output>
  ${paperOf?`<p>Paper · ${esc(paperOf.title)}${home.span?.quote?' · “'+esc(home.span.quote)+'”':''}</p>`:''}
  <label>Argument<input class="input" id="subject" value="${esc(current.argument)}"></label>
  <label>Direction<select class="select" id="direction"><option value="bottom_up">↑ Bottom up</option><option value="top_down">↓ Top down</option></select></label>
  <p id="premise">${spine[current.direction]}</p><br>`+spine.levels.map(({order,label},i)=>`
  ${order===9?'<div class="kicker">Three parallel tests</div><div class="split">':''}
  <details ${i===0?'open':''}><summary><b>${String(order).padStart(2,'0')}</b>　${label}</summary>
  <label>Question<textarea class="input" data-field="questions" data-i="${i}">${esc(current.questions[i])}</textarea></label>
  <label>Response<textarea class="input" rows="5" data-field="answers" data-i="${i}">${esc(current.answers[i])}</textarea></label><label>Finding<select class="select" data-field="findings" data-i="${i}"><option value="">Not recorded</option>${FINDINGS.map(f=>`<option${f===current.findings[i]?' selected':''}>${f}</option>`).join('')}</select></label><p class="recheck" data-recheck="${i}" hidden><span></span> <button class="btn small" type="button" data-holds="${i}">Still holds</button></p></details>
  ${order===11?'</div>':''}`).join('')+'<output id="progress"></output><output id="guard"></output>'
  $('#direction').value=current.direction
  $('#bit').value=current.bit.digest
  $('#bit').onchange=e=>{finish();swapBit(setsFor(current).find(b=>b.digest===e.target.value))}
  $('#loadBit').onclick=()=>$('#bitFile').click()
  $('#bitFile').onchange=async e=>{
    const file=e.target.files[0];e.target.value=''
    try{if(file){const bit=await addBit(JSON.parse(await file.text()));if(bit.kind==='questions')swapBit(bit);$('#bitSays').textContent=bitName(bit)+' loaded.'}}
    catch(err){$('#bitSays').textContent='Could not load this set. '+(err instanceof SyntaxError?'It is not valid JSON.':err.message)}
  }
  $('#saveBit').onclick=()=>{const {digest,...bit}=current.bit;exportRun(bit,'ORBITS-bit-'+bit.id)}
  $('#wordCheck').onclick=()=>{
    const bit=allBits().findLast(b=>b.method==='words'),d=current
    if(!d.argument.trim()&&!paperOf){$('#bitSays').textContent='Write the argument first.';return}
    const c=byId(graph.cases,d.case)||addCase(graph,{claim:d.argument,id:d.case})
    d.case=c.id;if(d.argument.trim())reword(graph,c,d.argument)
    const answer=checkWords(graph,c,bit)
    saveGraph();keep()
    $('#bitSays').textContent=answer
  }
  function progress(){
    const gaps=spine.levels.filter((l,i)=>!current.answers[i].trim()||!current.questions[i].trim())
    const again=spine.levels.filter((l,i)=>current.recheck[i])
    $('#progress').textContent=[gaps.length?'Open entries · '+gaps.map(l=>l.label).join(', '):'',again.length?'Recheck · '+again.map(l=>l.label).join(', '):''].filter(Boolean).join(' — ')||'All entries filled · independent verification pending'
    for(const p of sheet.querySelectorAll('[data-recheck]')){const why=current.recheck[p.dataset.recheck];p.hidden=!why;$('span',p).textContent=why+'. Does this answer still stand?'}
    const early=current.direction==='bottom_up'?spine.levels.filter((l,i)=>i<12&&assumesA0(current.answers[i])):[]
    $('#guard').textContent=early.length?'Bottom up · “God Is” already appears at '+early.map(l=>l.label).join(', ')+'. Check that the conclusion is not being assumed.':''
  }
  sheet.oninput=({target:t})=>{
    const field=t.dataset.field||({subject:'argument',direction:'direction',reviewer:'reviewer'})[t.id]
    if(!field)return
    const obj=t.dataset.field?current[field]:current,key=t.dataset.i??field
    const time=new Date().toISOString(),level=t.dataset.field?Number(key)+1:null
    // One visit to a field is one change, however many keys it takes.
    if(editing&&editing.field===field&&editing.level===level){editing.after=t.value;editing.time=time}
    else{editing={time,started:time,field,level,before:obj[key],after:t.value,...(level&&{bit:bitName(current.bit)})};current.changes.push(editing)}
    obj[key]=t.value
    if(field==='answers'){current.recheck[key]='';if(t.value.trim()!==editing.before.trim())reopen(Number(key))}
    if(field==='argument')current.answers.forEach((a,j)=>{if(a.trim())current.recheck[j]='The argument was reworded'})
    $('#premise').textContent=spine[current.direction]
    progress();keep()
  }
  finish=()=>{
    if(!editing)return
    if(editing.before===editing.after)current.changes.splice(current.changes.indexOf(editing),1)
    editing=null;logAll();keep()
  }
  sheet.onclick=e=>{
    const i=e.target.dataset.holds
    if(i===undefined)return
    current.changes.push({time:new Date().toISOString(),field:'recheck',level:Number(i)+1,before:current.recheck[i],after:'Still holds',bit:bitName(current.bit)})
    current.recheck[i]=''
    logAll(Number(i))
    progress();keep()
  }
  progress()
}
// Every loaded set, plus any older version this review was answered with.
const setsFor=d=>[...allBits(),d.bit,...Object.values(d.shelf).map(s=>s.bit)].filter((b,i,all)=>b.kind==='questions'&&all.findIndex(x=>x.digest===b.digest)===i)
// Put this set's answers away and take out the other set's, blank if it has not been used yet.
function swapBit(bit){
  const d=current,old=d.bit
  if(!bit||bit.digest===old.digest)return
  const take=({questions,answers,findings,recheck,logged})=>({questions,answers,findings,recheck,logged})
  d.shelf[old.digest]={bit:old,...take(d)}
  const empty=()=>spine.levels.map(()=>'')
  Object.assign(d,take(d.shelf[bit.digest]||{questions:questionsOf(bit),answers:empty(),findings:empty(),recheck:empty(),logged:empty()}),{bit})
  delete d.shelf[bit.digest]
  d.changes.push({time:new Date().toISOString(),field:'bit',level:null,before:bitName(old),after:bitName(bit)})
  logAll();edit(drafts.indexOf(d));keep()
}
function checkWords(g,c,bit){
  const text=byId(g.sources,c.source)?.text
  const passage=c.span?.quote||(c.whole?text:claimOf(c))||claimOf(c)
  const answer=runWords(bit,passage)
  useBit(g,bit)
  addReading(g,{case:c.id,level:3,bit:bit.digest,question:bit.levels[0].questions.join('\n'),lane:'words',kind:'Method',reader:'Word finder',answer,status:''})
  return answer
}
// Open a claim from the graph as Your argument. The draft it replaces is kept with its own claim.
function openClaim(id){
  logAll()
  if(drafts[1].case)others[drafts[1].case]=drafts[1]
  if(drafts[1].case!==id){
    const d=others[id]||readDraft({...blank(),argument:claimOf(byId(graph.cases,id)),case:id,reviewer:drafts[1].reviewer})
    d.argument=claimOf(byId(graph.cases,id));drafts[1]=d
  }
  delete others[id]
  edit(1);keep();nav('spine')
  $('#sheet').scrollIntoView()
}
const assumesA0=text=>/\bgod\s+(is|exists)\b/i.test(text)
$('#openReview').onclick=()=>$('#reviewFile').click()
$('#reviewFile').onchange=async e=>{
  const file=e.target.files[0]
  try{
    if(!file)return
    const data=JSON.parse(await file.text()),inner=data?.review??data
    for(const x of [inner,...Object.values(inner?.shelf||{})])if(x?.bit)x.bit=await addBit(x.bit)
    const draft=readDraft(data),mine=drafts[1]
    if((mine.argument.trim()||mine.answers.some(a=>a.trim()))&&!confirm('Replace Your argument with this file? Download the current version first to keep it.'))return
    logAll();drafts[1]=draft;logAll();edit(1);keep()
  }catch(err){$('#kept').textContent='Could not open this file. '+(err instanceof SyntaxError?'It is not valid JSON.':err.message)}
  finally{e.target.value=''}
}
$('#startOver').onclick=()=>{
  const i=drafts.indexOf(current)
  if(!confirm(i?'Clear Your argument, including its edit history? Answers already in the graph stay there.':'Restore the original self-review and remove your edits?'))return
  logAll()
  drafts[i]=readDraft(i?blank():JSON.parse(example))
  edit(i);keep()
}
$('#example').onclick=()=>{edit(0);keep()}
$('#own').onclick=()=>{edit(1);keep()}
$('#standard').onclick=()=>exportRun(spine,'SPINE')
$('#saveReview').onclick=()=>exportRun({standard:spine,review:current,verification:'pending'},'SPINE-review')
edit(saved?.shown===1?1:0)
if(saved)logAll()
