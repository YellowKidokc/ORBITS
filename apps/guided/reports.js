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
const words=value=>typeof value==='string'?value:JSON.stringify(value)??''
// Nested records become indented lines, so nothing prints as raw JSON.
function outline(value,depth=0){
  const pad='  '.repeat(depth)
  if(value===null||value===undefined||value==='')return pad+'Not recorded'
  if(typeof value!=='object')return pad+String(value)
  const rows=Array.isArray(value)?value.map((v,i)=>[String(i+1)+'.',v]):Object.entries(value).map(([k,v])=>[k.replaceAll('_',' ')+':',v])
  if(!rows.length)return pad+'None recorded'
  return rows.map(([k,v])=>v&&typeof v==='object'?pad+k+'\n'+outline(v,depth+1):pad+k+' '+(v===null||v===''?'Not recorded':v)).join('\n')
}
const paragraphs=parts=>parts.filter(x=>x!==false&&String(x??'').trim()).join('\n')
// Show only what an edit removed and added, with a little surrounding text.
function editText(before,after){
  const a=[...words(before)],b=[...words(after)]
  let x=0,y=0
  while(x<a.length&&x<b.length&&a[x]===b[x])x++
  while(y<a.length-x&&y<b.length-x&&a[a.length-1-y]===b[b.length-1-y])y++
  const cut=a.slice(x,a.length-y).join(''),put=b.slice(x,b.length-y).join(''),near=a.slice(Math.max(0,x-24),x).join('')
  return paragraphs([near&&'After “'+(x>24?'…':'')+near+'”',cut&&'Removed “'+cut+'”',put&&'Added “'+put+'”'])||'No change in wording'
}
// Collects source spans. Offsets count code points, as the report format requires.
function spanner(c){
  return (quote,near)=>{
    if(!quote)return ''
    const found=[]
    for(let at=c.source_text.indexOf(quote);at>=0;at=c.source_text.indexOf(quote,at+quote.length))found.push(at)
    if(!found.length)return ''
    const n=Math.max(0,near===undefined?0:found.indexOf(near)),known=c.spans.find(s=>s.quote===quote&&s.occurrence===n+1)
    if(near!==undefined&&!found.includes(near))return ''
    if(known)return known.span_id
    const start=[...c.source_text.slice(0,found[n])].length,id='S'+String(c.spans.length+1).padStart(3,'0')
    c.spans.push({span_id:id,quote,occurrence:n+1,start,end:start+[...quote].length})
    return id
  }
}
const argumentRecord=(id,claim,more={})=>({argument_id:id,claim,depends_on:[],span_ids:[],review_status:'Proposed',
  toulmin:{data:'',warrant:'',backing:'',qualifier:'',exception:''},aspic:{target:'',attack_type:'',objection:'',reply:''},...more})
const ran=(c,method,finding,reviewer='')=>c.method_reviews.push({method,status:'Run',finding,reviewer})
const requeue=(c,i,reason)=>{
  c.levels[i].recheck_status='Paused'
  c.recheck_queue.push({queue_id:'Q'+String(c.recheck_queue.length+1).padStart(3,'0'),level_id:c.levels[i].level_id,reason,status:'Open'})
}

function fromSpine(c,data){
  let draft=data?.review??data
  if(Array.isArray(data?.levels)){
    if(data.levels.length!==13||data.levels.some((l,i)=>l.order!==i+1||l.label!==spine.levels[i].label||typeof l.question!=='string'))throw Error('Expected the 13 ordered SPINE levels.')
    draft={questions:data.levels.map(l=>l.question),answers:Array(13).fill(''),argument:'SPINE · Blank record'}
  }
  draft=readDraft(draft)
  c.title=draft.argument||'SPINE · Working record'
  c.source_text=paragraphs(['No paper was attached to this SPINE review.','Question set: '+bitName(draft.bit),draft.reviewer&&'Reviewer: '+draft.reviewer,Object.keys(draft.shelf).length&&'Also answered with: '+Object.values(draft.shelf).map(s=>bitName(s.bit)).join(', ')+'. Print those from the Graph tab.','Argument under review: '+(draft.argument||'Not recorded'),draft.source&&'Origin: '+draft.source])
  c.review.position=spine[draft.direction]
  c.review.reviewer=draft.reviewer
  c.levels.forEach((l,i)=>{
    l.answer=draft.findings[i]&&draft.answers[i].trim()?'Finding: '+draft.findings[i]+'\n'+draft.answers[i]:draft.answers[i]
    l.questions=questionsOf(draft.bit)[i].split('\n')
    if(draft.questions)l.questions=[draft.questions[i]]
    if(draft.recheck?.[i])requeue(c,i,draft.recheck[i])
  })
  const names={questions:'Question',answers:'Response',argument:'Argument',direction:'Direction',recheck:'Recheck',findings:'Finding',bit:'Question set',reviewer:'Reviewer'}
  c.change_log=draft.changes.map((x,i)=>({
    change_id:'C'+String(i+1).padStart(4,'0'),
    revision_id:x.level?'L'+String(x.level).padStart(2,'0')+' '+spine.levels[x.level-1].label:'Whole review',actor:'',
    action:(names[x.field]||words(x.field))+'\n'+editText(x.before,x.after)+(x.joined?'\n'+x.joined+' keystroke records joined':''),
    reason:'',timestamp:words(x.time)}))
  if(draft.direction==='bottom_up'){
    const early=spine.levels.filter((l,i)=>i<12&&assumesA0(draft.answers[i])).map(l=>l.label)
    if(early.length)c.unsupported_sections.push('Bottom-up review: “God Is” already appears at '+early.join(', ')+'. Check that the conclusion is not assumed')
  }
}

function fromTrials(c,data){
  if(!data.trials.length)throw Error('Complete a choice or check a permission first.')
  c.title='Simulation · '+data.trials.length+' recorded actions'
  c.source_text='No paper was attached. This report records actions in the ORBITS simulation, which follows the working model’s own rules.'
  c.levels[6].answer=data.trials.map((t,i)=>{
    if(![t.agent,t.operation,t.result].every(x=>typeof x==='string'))throw Error('Incomplete simulation entry.')
    return paragraphs([String(i+1)+'. '+t.agent+' / '+t.operation+' → '+t.result,t.authority&&'Stated authority: '+t.authority,t.time,t.readout,t.state])
  }).join('\n\n')
  c.review.unknowns='Model outcomes only. Independent assessment pending.'
}

function fromRun(c,data){
  c.title=String(data.source?.title||data.run_id)
  const paper=typeof data.source?.text==='string'&&data.source.text
  c.source_text=paper||paragraphs(['The full paper text was not included in this run.',outline(data.source)])
  const span=spanner(c)
  Object.keys(c.lenses).forEach((k,i)=>{const v=data.lenses?.['ORBITS'[i]];if(typeof v==='string')c.lenses[k]=v})
  const claims=data.claims??data.cases??[]
  if(!Array.isArray(claims))throw Error('The claims in this run are not a list.')
  const rows=new Map((data.rows||[]).map(r=>[r.id,r.text]))
  c.arguments=claims.map((x,i)=>{
    const id=String(x.claim_id||x.id||'C-'+(i+1)),support=x.support||[]
    const quotes=support.map(s=>s.quote).filter(q=>typeof q==='string')
    return argumentRecord(id,words(x.claim||x.claim_label||x.label||id),{
      depends_on:(data.links||[]).filter(l=>/depends/i.test(l.type)?l.from===id:l.to===id).map(l=>String(/depends/i.test(l.type)?l.to:l.from)+' ('+l.type+', '+(l.status||'unreviewed')+')'),
      span_ids:paper?quotes.map(q=>span(q)).filter(Boolean):[],
      review_status:words(x.verdict||x.assessment?.standing||'Proposed'),
      toulmin:{data:support.map(s=>s.quote||paragraphs([s.label,...(s.sentences||[]).map(k=>rows.get(k))])).join('\n')||(x.evidence?outline(x.evidence):''),warrant:words(x.bridge??''),backing:'',qualifier:'',exception:''},
      aspic:{target:'',attack_type:'',objection:x.rival?words(x.rival):'',reply:''}})
  })
  const used=['schema','run_id','source','lenses','claims','cases','readouts','verdict','rows','anchors','reference_points','links']
  const rest=Object.fromEntries(Object.entries(data).filter(([k,v])=>!used.includes(k)&&v!==null&&(typeof v!=='object'||Object.keys(v).length)))
  for(const [index,value] of [[3,claims],[4,data.links],[6,data.readouts],[11,rest],[12,data.verdict]])
    if(value&&Object.keys(value).length)c.levels[index].answer=outline(value)
  const run=words(data.verdict?.run??'')
  c.review.position=run?'Run verdict: '+run:''
}

// Review loops: each marked argument is examined alone, then all together.
function fromLoops(c,data){
  if(data.args.some(a=>!Array.isArray(a.answers)||!Array.isArray(a.tasks)||typeof data.paper!=='string'))throw Error('This review loop file is incomplete.')
  c.title='Argument review · '+data.args.length+(data.args.length===1?' argument':' arguments')
  c.source_text=data.paper
  const span=spanner(c),run=data.version===3,parts=c.levels.map(()=>[])
  const told=x=>paragraphs([x.choice&&'Decision: '+x.choice,x.variance&&'Wording against evidence: '+x.variance,x.assertion&&'Assertion: '+x.assertion,x.asserted&&'Asserted as: '+x.asserted,x.justified&&'Justified as: '+x.justified,x.evidence&&'Evidence: '+x.evidence,x.a&&'Reading A: '+x.a+' ('+(x.effectA||'')+')',x.b&&'Reading B: '+x.b+' ('+(x.effectB||'')+')',x.reason&&'Reason: '+x.reason])
  const pairs=(data.joint?.tasks||[]).map((t,i)=>[t,data.joint.answers[i]]).filter(([t])=>t.type==='pair')
  for(const a of data.args){
    const passage=data.paper.slice(a.start,a.end),check=a.inspection,name=a.id+' · '+a.title
    const targets=check?.targets||[],decided=a.answers.length===a.tasks.length
    c.arguments.push(argumentRecord(a.id,targets.map(t=>t.replace(/^Conclusion:\s*/i,'')).join(' ')||a.title,{
      span_ids:[span(passage,a.start)].filter(Boolean),
      depends_on:pairs.filter(([t,x])=>x?.choice==='Depends on'&&[t.left,t.right].includes(a.id)).map(([t])=>t.left+' × '+t.right+' (see decision for direction)'),
      review_status:check?.ok?'Rule checked under stated inputs':run?(a.answers[0]?'Reviewer: '+a.answers[0].choice:'Open'):decided?'Examined':'Open · '+a.answers.length+' of '+a.tasks.length,
      toulmin:{data:check?.kind==='boolean'?check.facts.join('\n'):check?.kind==='clock'?check.facts.map(f=>f.join(' at ')).join('\n'):'',warrant:check?.ok?check.reason:'',backing:'',qualifier:'',exception:''},
      aspic:{target:check?.counter?'Inference':'',attack_type:check?.counter?'Counterexample':'',objection:check?.counter?Object.entries(check.counter).map(([k,v])=>k+' = '+v).join(' · '):'',reply:''}}))
    if(run){
      if(targets.length)parts[3].push(name+'\n'+targets.join('\n'))
      parts[5].push(paragraphs([name,check.reason,...a.answers.map(told)]))
      if(!decided)requeue(c,5,a.id+': '+check.reason)
    }
    a.tasks.forEach((t,i)=>{
      const x=a.answers[i]
      if(t.type==='rung'){c.levels[t.number-1].questions=[t.q];if(x)parts[t.number-1].push(name+'\n'+told(x))}
      if(t.type==='fork'&&x)parts[2].push(name+' · “'+t.word+'”\n'+told(x))
    })
    if(!run&&!decided)c.unsupported_sections.push(a.id+': '+(a.tasks.length-a.answers.length)+' checks still open')
  }
  const j=data.joint
  if(j?.inspection){
    parts[11].push(paragraphs(['Combined review',j.inspection.reason,...j.answers.map(told)]))
    if(j.answers.length<j.tasks.length)requeue(c,11,'Combined review: '+j.inspection.reason)
  }else j?.tasks.forEach((t,i)=>{
    const x=j.answers[i]
    if(x)parts[t.type==='pair'?11:t.number-1].push('Combined review'+(t.type==='pair'?' · '+t.left+' × '+t.right:'')+'\n'+told(x))
  })
  if(j&&!j.inspection&&j.answers.length<j.tasks.length)c.unsupported_sections.push('Combined review: '+(j.tasks.length-j.answers.length)+' checks still open')
  c.levels.forEach((l,i)=>l.answer=parts[i].join('\n\n'))
  c.method_reviews=[]
  const formal=data.args.filter(a=>['boolean','clock'].includes(a.inspection?.kind))
  if(formal.length)ran(c,'Formal check',formal.map(a=>a.id+': '+a.inspection.reason).join('\n'))
  c.method_reviews.push({method:'Formal check of prose',status:'Unrun',finding:'',reviewer:''},{method:'AI',status:'Unrun',finding:'',reviewer:''})
  c.decision_history=(data.events||[]).map((e,i)=>({decision_id:'D'+String(i+1).padStart(4,'0'),revision_id:e.lane+' · check '+(e.index+1),decision:e.action==='hold'?'Held open':e.action==='reopen'?'Reopened':words(e.data?.choice??e.action),actor:'',reason:words(e.data?.reason??''),timestamp:words(e.at)}))
}

// Independent review: two word matchers, one AI reading, and a person's rulings.
function fromDual(c,data){
  if(data.rows.length!==13||typeof data.run.paper!=='string')throw Error('This independent review file is incomplete.')
  const {run,rows}=data,span=spanner(c)
  c.title=words(run.title);c.source_text=run.paper
  const readers=['Cues','Relations','AI'],labels={Cues:'Python A · word match',Relations:'Python B · word match',AI:'AI · '+words(run.provider)},axes={paper:'In paper',external:'Wider evidence',duty:'Paper’s duty'}
  rows.forEach((r,i)=>{
    const l=c.levels[i],rulings=r.rulings||[]
    l.questions=[words(r.question)]
    const latest=Object.entries(axes).map(([k,name])=>[name,rulings.filter(x=>x.axis===k).at(-1)]).filter(([,x])=>x)
    l.answer=[
      latest.length?'Reviewer decision\n'+latest.map(([name,x])=>name+': '+x.value+' ('+x.reviewer+'). '+x.reason).join('\n'):'No reviewer decision yet. The readings below are proposals.',
      ...readers.map(k=>{
        const x=r.readers?.[k];if(!x)return labels[k]+'\nNo reading recorded'
        if(x.error)return labels[k]+'\nFailed: '+x.error
        // Files exported before the labels changed still carry assessment words.
        const seen=k==='AI'||/^(Marker found|No marker)$/.test(x.paper)?x.paper:/^(Not discussed|Unreviewed)$/.test(x.paper)?'No marker':'Marker found'
        const outside=k==='AI'||x.external!=='Partial'?x.external:'Passage match'
        const id=x.quote?span(x.quote):''
        if(id&&!l.record_ids.includes(id))l.record_ids.push(id)
        return paragraphs([labels[k],'In paper: '+seen+' · Wider evidence: '+outside+' · Duty: '+x.duty,x.quote&&'Paper: “'+x.quote+'”',x.reference&&'Outside: “'+x.reference+'”',x.reason,x.need&&'Still needed: '+x.need])
      })].join('\n\n')
    if(!rulings.some(x=>x.choice!=='Defer'))requeue(c,i,'No reviewer decision')
    if(r.differences?.length)c.unsupported_sections.push(l.level_id+' '+l.level+': the AI reading conflicts with the word matches on '+r.differences.map(k=>axes[k].toLowerCase()).join(', '))
    rulings.forEach(x=>c.decision_history.push({decision_id:'D'+String(x.id).padStart(4,'0'),revision_id:l.level_id+' '+l.level+' · '+axes[x.axis],decision:words(x.value)+' via '+x.choice,actor:words(x.reviewer),reason:words(x.reason),timestamp:words(x.created)}))
  })
  c.arguments=(data.links||[]).map((x,i)=>argumentRecord('ARG-'+String(i+1).padStart(3,'0'),x.claim,{review_status:'Proposed from the wording “'+x.kind+'”, line '+x.line,span_ids:[span(x.claim)].filter(Boolean),toulmin:{data:x.premise,warrant:'',backing:'',qualifier:'',exception:''}}))
  if(run.sources)c.levels[6].answer+='\n\nOutside excerpts supplied\n'+run.sources
  c.method_reviews=[]
  ran(c,'Python','Two word matchers ran on 13 levels. They locate wording and assess nothing.')
  const ai=rows.filter(r=>r.readers?.AI&&!r.readers.AI.error).length
  if(ai)ran(c,'AI','Readings for '+ai+' of 13 levels. These are proposals.',words(run.provider))
  else c.method_reviews.push({method:'AI',status:'Unrun',finding:'',reviewer:''})
}

// One claim or several from the shared graph. Every answer keeps its reader, question set and reading ID.
function fromGraph(c,data){
  const g=data,cases=g.only?[byId(g.cases,g.only)]:g.cases
  checkGraph(g)
  if(!cases.length||cases.some(x=>!x))throw Error('The graph holds no claims yet.')
  const several=cases.length>1,sources=g.sources.filter(s=>cases.some(x=>x.source===s.id)),ids=new Set(cases.map(x=>x.id))
  c.title=several?'Shared graph · '+cases.length+' claims':claimOf(cases[0])
  // The report checks quotations against one text, so several papers are printed one after another.
  c.source_text=sources.length?sources.map(s=>(sources.length>1?s.title+'\n':'')+s.text).join('\n\n'):'No paper was attached. The claim'+(several?'s were':' was')+' entered directly.'
  const place=span=>{
    if(!span?.quote||span.ambiguous||sources.length!==1)return ''
    const known=c.spans.find(x=>x.start===span.start&&x.quote===span.quote);if(known)return known.span_id
    const before=[...c.source_text].slice(0,span.start).join('');let n=1
    for(let at=c.source_text.indexOf(span.quote);at>=0&&at<before.length;at=c.source_text.indexOf(span.quote,at+span.quote.length))n++
    const id='S'+String(c.spans.length+1).padStart(3,'0');c.spans.push({span_id:id,quote:span.quote,occurrence:n,start:span.start,end:span.end});return id
  }
  const all=g.readings.filter(r=>ids.has(r.case)),now=cases.flatMap(x=>currentReadings(g,x.id)),used=g.bits.filter(b=>all.some(r=>r.bit===b.digest))
  const set=r=>bitName(bitOf(g,r))+(r.edited?', question edited':'')
  c.levels.forEach((l,i)=>{
    const here=now.filter(r=>r.level===i+1&&live(r))
    const asked=[...new Set(here.map(r=>(used.length>1||r.edited?set(r)+': ':'')+r.question.replaceAll('\n',' ')))]
    if(asked.length)l.questions=asked
    l.answer=cases.map(x=>{
      const mine=here.filter(r=>r.case===x.id)
      return mine.length?(several?'Claim · '+claimOf(x)+'\n':'')+mine.map(r=>paragraphs([r.reader+' · '+set(r)+' · '+r.id,r.status&&'Finding: '+r.status,r.answer,r.span?.quote&&'Paper: “'+r.span.quote+'”'+(r.span.ambiguous?' (appears more than once)':'')])).join('\n\n'):''
    }).filter(Boolean).join('\n\n')
    l.record_ids=here.flatMap(r=>[r.id,place(r.span)]).filter(Boolean)
    for(const k of ['top_down','bottom_up']){const by=[...new Set(here.filter(r=>r.direction===k).map(r=>r.reader))];if(by.length)l[k]='Answered in this direction by '+by.join(', ')}
    const again=here.map(r=>[r,staleReason(g,r)]).filter(([,why])=>why)
    if(again.length)requeue(c,i,again.map(([r,why])=>r.reader+' ('+r.id+'): '+why).join('. '))
  })
  c.arguments=cases.map(x=>argumentRecord(x.id,claimOf(x),{span_ids:[place(x.span)].filter(Boolean),
    review_status:caseReason(g,x.id)||(isAxiom(x)?'Granted as axiom '+axiomName(g,x):'Proposed'),
    depends_on:axiomsOf(g).filter(a=>reach(g,x.id).has(a.id)).map(a=>(needsOf(g,x.id).has(a.id)?'Needs axiom ':'Is supported by axiom ')+axiomName(g,a)+' “'+claimOf(a)+'”').concat((()=>{const t=grounded(g),r=rootOf(t);return r&&r.id!==x.id&&needsOf(t,x.id).has(r.id)&&!reach(g,x.id).has(r.id)?['Needs axiom A0 “God Is” by the ORBITS rule that every axiom rests on it. The paper is not recorded as saying so']:[]})(),activeLinks(g).filter(l=>l.from===x.id||l.to===x.id).map(l=>(l.from===x.id?l.type+' “'+claimOf(byId(g.cases,l.to))+'”':'“'+claimOf(byId(g.cases,l.from))+'” '+l.type.toLowerCase()+' this')+(l.reason?'. '+l.reason:'')))}))
  if(several)axiomNotes(g).forEach(x=>c.unsupported_sections.push(x))
  cases.forEach(x=>{const why=caseReason(g,x.id);if(why)c.unsupported_sections.push('Claim “'+claimOf(x)+'”: '+why)})
  for(const x of cases.flatMap(x=>conflictsOf(g,x.id)))c.unsupported_sections.push('Level '+x.level+' '+LEVEL_NAMES[x.level-1]+(several?' of “'+claimOf(byId(g.cases,x.case))+'”':'')+': findings differ. '+x.readings.map(r=>r.reader+' with '+bitName(bitOf(g,r))+' says '+r.status).join('. ')+(x.ruling?'. Ruled: '+x.ruling.decision+', by '+x.ruling.reviewer:'. No ruling yet'))
  // The closing page repeats only what the records already say.
  const told=now.filter(r=>live(r)&&r.status),open=told.filter(r=>['Unresolved','Contested','Not discussed'].includes(r.status))
  const tell=list=>list.map(r=>(several?claimOf(byId(g.cases,r.case))+' · ':'')+r.reader+': '+r.status).join('. ')
  c.review.position=tell(told.filter(r=>r.level===13))
  c.review.unknowns=[...new Set(open.map(r=>r.level))].sort((a,b)=>a-b).map(n=>LEVEL_NAMES[n-1]+': '+[...new Set(open.filter(r=>r.level===n).map(r=>r.status))].join(', ')).join('. ')
  c.review.reviewer=[...new Set(now.filter(r=>live(r)&&r.kind!=='Method').map(r=>r.reader))].join(', ')
  // Every set and reader that was tried is listed, including ones whose answers were later replaced.
  c.method_reviews=used.flatMap(b=>[...new Set(all.filter(r=>r.bit===b.digest).map(r=>r.reader))].map(reader=>{
    const mine=now.filter(r=>r.bit===b.digest&&r.reader===reader&&live(r))
    return {method:bitName(b)+' · '+b.digest.slice(0,12),status:'Run',finding:'Answers now standing at '+new Set(mine.map(r=>r.level)).size+' of '+b.levels.length+(b.levels.length===1?' level':' levels')+'.',reviewer:reader}
  }))
  const revised=all.filter(r=>r.replaces)
  c.change_log=[...cases.flatMap(x=>x.wordings.slice(1).map((w,i)=>({change_id:x.id+'-'+(i+2),revision_id:'Claim wording',actor:'',action:editText(x.wordings[i].text,w.text),reason:'',timestamp:words(w.time)}))),
    ...revised.map(r=>{const was=byId(g.readings,r.replaces);return {change_id:r.id,revision_id:'L'+String(r.level).padStart(2,'0')+' '+LEVEL_NAMES[r.level-1]+' · replaces '+was.id,actor:r.reader,
      action:paragraphs([was.answer===r.answer?'Answer unchanged':editText(was.answer,r.answer),was.status!==r.status&&'Finding: '+(was.status||'not recorded')+' → '+(r.status||'not recorded')]),reason:r.reason,timestamp:r.time}})]
  c.decision_history=g.rulings.filter(x=>ids.has(x.case)).map(x=>({decision_id:x.id,revision_id:'L'+String(x.level).padStart(2,'0')+' '+LEVEL_NAMES[x.level-1]+' · between '+x.between.join(', '),decision:x.decision,actor:x.reviewer,reason:x.reason,timestamp:x.time}))
}

// A finished Research Studio scan: every argument at every level, your marks, and what the arguments do together.
function fromScan(c,data){
  const {paper}=data,map=paper.map,text=data.source.text,whole=paper.together
  c.title=words(data.source.title);c.source_text=text
  const place=spanner(c),span=q=>q&&text.indexOf(q)>=0&&text.indexOf(q)===text.lastIndexOf(q)?place(q):''
  const say=id=>id==='A0'?'A0 “God Is”':(map.statements.find(s=>s.id===id)?.text??'unknown statement')
  const voice={objection:'an objection, not the author’s belief',quotation:'quoted from someone else',concession:'granted only for the moment',unclear:'the scan could not tell whose view this is'}
  c.levels.forEach((l,i)=>{
    const parts=paper.readings.map(r=>{
      const v=r.levels[i],a=map.arguments.find(x=>x.id===r.argument)
      for(const x of v.answers){const id=x.verification==='exact'?span(x.quote):'';if(id&&!l.record_ids.includes(id))l.record_ids.push(id)}
      return paragraphs([r.argument+' · '+(a?.title||''),...v.answers.map(x=>x.text+(x.by==='reviewer'?' (proposed by the AI, not stated by the paper)':'')+(x.quote?x.verification==='exact'?'\nPaper: “'+x.quote+'”':'\nThe AI gave a quote that is not in the paper word for word.':'')),
        ...(i===1?r.axiom_tests.map(t=>paragraphs(['Tested as an axiom: '+say(t.statement),'Granted without showing it: '+t.granted_without_showing,'Could a reader deny it: '+t.reader_could_deny,'Remove it: '+t.removed_what_fails,t.other_route&&'Another route: '+t.other_route,'Result: '+t.result.replace('_',' ')])):[]),
        'Finding: '+v.finding,v.open&&'Open: '+v.open])
    })
    const mine=(data.marks||[]).filter(m=>m.kind.toLowerCase()===l.level.toLowerCase())
    mine.forEach(m=>{const id=span(m.quote);if(id&&!l.record_ids.includes(id))l.record_ids.push(id)})
    if(mine.length)parts.push(paragraphs(['Your marks',...mine.map(m=>'“'+m.quote+'”'+(m.note?'\n'+m.note:''))]))
    if(whole&&i===2&&whole.definition_shifts.length)parts.push(paragraphs(['Across the arguments',...whole.definition_shifts.map(x=>x.term+' ('+x.arguments.join(', ')+'): '+x.change)]))
    if(whole&&i===7&&whole.independent_support)parts.push('Across the arguments\n'+whole.independent_support)
    if(whole&&i===8&&whole.contradictions.length)parts.push(paragraphs(['Across the arguments',...whole.contradictions.map(x=>x.statements.map(say).join(' / ')+': '+x.why)]))
    if(i===11)for(const [n,r] of data.reports.entries())parts.push(paragraphs(['Section '+(n+1)+' of '+data.reports.length+' · six lenses',...r.lenses.map(x=>x.key+' · '+x.verdict+'. '+x.reason)]))
    if(whole&&i===12)parts.push(paragraphs(['All arguments together',whole.roles,whole.survives.length&&'Survives: '+whole.survives.join('. '),whole.assessment]))
    l.answer=parts.join('\n\n')
  })
  const names=Object.keys(c.lenses),one=data.reports.length===1
  names.forEach((k,i)=>{c.lenses[k]=data.reports.map((r,n)=>{const x=r.lenses.find(y=>y.key==='ORBITS'[i]);return x?one?x.reason:'Section '+(n+1)+': '+x.verdict:''}).filter(Boolean).join('. ')})
  c.arguments=map.arguments.map(a=>{
    const r=paper.readings.find(x=>x.argument===a.id),used=(...roles)=>(r?.uses||[]).filter(u=>roles.includes(u.role)),told=n=>(r?.levels[n].answers||[]).map(x=>x.text).join('\n')
    const target=map.statements.find(s=>s.id===a.target)
    return argumentRecord(a.id,(voice[a.standing]?'('+voice[a.standing]+') ':'')+say(a.target),{
      depends_on:used('foundation','axiom','definition','premise','evidence','unclear').map(u=>u.statement+' ('+u.role+'): '+say(u.statement)),
      span_ids:[span(target?.verification==='exact'?target.quote:'')].filter(Boolean),
      review_status:r?'AI reading: '+r.levels[12].finding:'Not read',
      toulmin:{data:used('premise','evidence').map(u=>say(u.statement)).join('\n'),warrant:told(5),backing:told(7),qualifier:r?.levels[12].finding??'',exception:''},
      aspic:{target:used('challenge').map(u=>u.against).filter(Boolean).join(', '),attack_type:'',objection:used('challenge').map(u=>say(u.statement)).join('\n'),reply:''}})
  })
  // Claims from the section reading keep their own numbers, apart from the paper-wide arguments.
  c.arguments.push(...data.cases.map(x=>argumentRecord('CLAIM '+x.id,x.claim,{review_status:'Proposed by the AI, not checked',span_ids:x.support.filter(s=>s.verification==='exact').map(s=>span(s.quote)).filter(Boolean),
    depends_on:data.links.filter(l=>l.from===x.id).map(l=>'CLAIM '+l.to),
    toulmin:{data:x.support.map(s=>s.verification==='exact'?s.quote:'A quote that is not in the paper word for word was left out.').join('\n'),warrant:words(x.bridge??''),backing:'',qualifier:'',exception:''},aspic:{target:'',attack_type:'',objection:x.rival?words(x.rival):'',reply:''}})))
  c.review.position=whole?.assessment??''
  c.review.unknowns=(whole?.unresolved||[]).join('. ')
  c.review.reviewer='AI reading by '+paper.model+'. No person has approved it.'
  c.review.reflection=(data.marks||[]).filter(m=>m.kind==='Marked').map(m=>'“'+m.quote+'”'+(m.note?' '+m.note:'')).join('\n')
  for(const x of map.not_examined)c.unsupported_sections.push('Argument not examined: '+x)
  c.method_reviews=[]
  ran(c,'AI','Read '+paper.readings.length+' arguments through 13 levels and '+data.reports.length+' sections. These are proposals.',paper.model)
  if(data.marks?.length)ran(c,'Your own reading',data.marks.length+' marked passages.','You')
  c.method_reviews.push({method:'Formal check',status:'Unrun',finding:'',reviewer:''})
}

const READERS=[
  [d=>d?.paper?.map&&Array.isArray(d.reports)&&Array.isArray(d.cases),fromScan,'Research Studio'],
  [d=>d?.schema===GRAPH,fromGraph,'Shared graph'],
  [d=>Array.isArray(d?.args)&&typeof d.paper==='string',fromLoops,'Argument review'],
  [d=>d?.run&&Array.isArray(d.rows)&&typeof d.run==='object',fromDual,'Independent review'],
  [d=>Array.isArray(d?.trials),fromTrials,'Simulation'],
  [d=>Array.isArray((d?.review??d)?.answers)||Array.isArray(d?.levels),fromSpine,'SPINE'],
  [d=>typeof d?.run_id==='string'&&d.run_id,fromRun,'Run review'],
]
async function prepare(input){
  const number=++ticket
  $('#formats').hidden=true
  $('#ready').textContent='Preparing report…'
  try{
    const data=JSON.parse(input instanceof File?await input.text():JSON.stringify(input))
    const match=READERS.find(([test])=>test(data))
    if(!match)throw Error('Choose a graph, SPINE, simulation, run, argument review or independent review JSON export.')
    const result=JSON.parse(JSON.stringify(reportTemplate)),c=result.companion
    c.people=[];c.arguments=[];c.spans=[]
    c.levels.forEach((l,i)=>{l.questions=[spine.levels[i].question];l.record_ids=[]})
    match[1](c,data)
    // Say plainly what this record does not contain.
    for(const [name,value] of Object.entries(c.lenses))if(!value.trim())c.unsupported_sections.push('Lens '+name+': not recorded')
    for(const m of c.method_reviews)if(m.status==='Unrun')c.unsupported_sections.push(m.method+': not run')
    if(!c.arguments.length)c.unsupported_sections.push('No separate argument records')
    c.source_hash=await digestText(c.source_text)
    const edits=c.change_log.length
    c.change_log.push({change_id:SEAL,revision_id:'Whole report',actor:'Auto',action:(edits?edits+(edits===1?' change is':' changes are')+' listed above.':'No other changes are recorded.')+'\nSHA-256 '+await recordHash(c),reason:'Shows whether the report changed after export. It does not show who made it.',timestamp:new Date().toISOString()})
    if(number!==ticket)return
    const problems=schemaErrors(result,reportSchemaFor,reportSchemaFor)
    if(problems.length)throw Error('This record does not fit the report. '+problems.slice(0,3).join('. '))
    const html=reportShell.replace('__ORBITS_PAYLOAD__',()=>JSON.stringify(result).replaceAll('<','\\u003c')).replace('ORBITS    /    SPINE','ORBITS    /    '+match[2])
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
  return reportShell.replace('__ORBITS_PAYLOAD__',()=>JSON.stringify(result).replaceAll('<','\\u003c')).replace('ORBITS    /    SPINE','ORBITS    /    Blank template').replace('</head>','<script>window.BLANK=true<\/script><style>'+blankCss+'</style></head>').replace(/<\/body>(?![\s\S]*<\/body>)/,()=>'<script>'+blankTidy+'<\/script></body>')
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
