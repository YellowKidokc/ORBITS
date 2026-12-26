const graphPage=document.createElement('section')
graphPage.className='view shell hero';graphPage.id='view-graph';graphPage.dataset.view='graph';graphPage.hidden=true
review.after(graphPage)
$('.nav-btn[data-nav=spine]').insertAdjacentHTML('afterend','<button class="nav-btn" data-nav="graph">Graph</button>')
graphPage.innerHTML=`<div class="kicker">ORBITS / Shared graph</div><h1>Every answer, kept.</h1>
<p class="deck">Each answer records who gave it, which question set was used and what it relied on. Nothing is overwritten. Different findings stay side by side until someone rules on them.</p>
<div class="actions"><button class="btn primary" id="graphAdd">Add saved files</button><button class="btn" id="graphPilot">Show the worked example</button><button class="btn" id="graphSave">Download graph</button><button class="btn" id="graphNodes">Nodes and edges</button><button class="btn" id="graphClear">Clear graph</button><input type="file" id="graphFile" accept=".json" multiple hidden></div>
<output id="graphSays" class="graph-says" aria-live="polite"></output>
<details class="graph-form"><summary>Add a paper or claim</summary><form id="claimForm"><label>Claim, in one sentence<input class="input" name="claim" required></label>
<div class="split"><label>Paper title<input class="input" name="title"></label><label>Exact passage from the paper<input class="input" name="quote"></label></div>
<label>Paper text<textarea class="input" name="text" rows="5"></textarea></label><label class="tick"><input type="checkbox" name="axiom"> Grant this as an axiom</label><button class="btn primary">Add claim</button></form></details>
<div class="lab"><h2>Claims</h2><div id="graphMap"></div><details class="graph-form" id="linkBox"><summary>Link two claims</summary><form id="linkForm"><div class="split"><label>This claim<select class="select" name="from"></select></label><label>Relation<select class="select" name="type"><option>Depends on</option><option>Supports</option><option>Contradicts</option></select></label><label>That claim<select class="select" name="to"></select></label></div>
<div class="split"><label>Your name<input class="input" name="reviewer" required></label><label>Reason<input class="input" name="reason" required></label></div><button class="btn primary">Add link</button></form></details></div>
<div class="lab" id="axiomView"></div>
<div class="lab" id="claimView"></div>
<div class="lab"><details><summary>Everything logged</summary><div id="graphTrail"></div></details></div>`
let shownClaim='',shownReading=''
const aside=new Set()
let topDown=true
const says=text=>{$('#graphSays').textContent=text}
const when=t=>t?String(t).slice(0,16).replace('T',' '):'No time recorded'
const cut=(t,n)=>[...t].length>n?[...t].slice(0,n-1).join('')+'…':t

// Claims sit to the right of what they lean on. Papers are on the left. Every other column is shifted
// half a row, so a link that skips a column passes between its boxes.
function drawMap(){
  const g=topDown?grounded(graph):graph,W=230,H=70,GX=90,GY=22
  if(!g.cases.length){$('#graphMap').innerHTML='<p>No claims yet. Answer a level in SPINE, add saved files or show the worked example.</p>';return}
  const depth=new Map(),lean=leans(g)
  const deep=(id,path=[])=>{
    if(path.includes(id))return 0
    if(depth.has(id))return depth.get(id)
    const d=1+Math.max(0,...lean.filter(([a])=>a===id).map(([,b])=>deep(b,[...path,id])))
    if(!path.length)depth.set(id,d)
    return d
  }
  g.cases.forEach(c=>deep(c.id))
  const at=new Map(),rows=[],put=(id,col)=>{const row=rows[col]=(rows[col]??-1)+1;at.set(id,[col*(W+GX)+4,row*(H+GY)+4+(col%2?(H+GY)/2:0)])}
  const sources=g.sources.filter(s=>g.cases.some(c=>c.source===s.id)),shift=sources.length?0:1
  sources.forEach(s=>put(s.id,0))
  g.cases.forEach(c=>put(c.id,depth.get(c.id)-shift))
  const cols=rows.length,high=Math.max(...rows.filter(x=>x!==undefined))+1,lines=[]
  const line=(from,to,kind,label)=>{
    const [ax,ay]=at.get(from),[bx,by]=at.get(to),back=bx<ax,same=bx===ax
    const x1=back||same?ax:ax+W,x2=same?bx:back?bx+W:bx,y1=ay+H*(label?.32:.5),y2=by+H*(label?.68:.5),bend=same?-GX*.7:(x2-x1)/2
    const d=`M${x1} ${y1}C${x1+bend} ${y1} ${same?x2+bend:x2-bend} ${y2} ${x2} ${y2}`
    lines.push(`<path class="edge ${kind}" d="${d}" ${label?'marker-end="url(#tip)"':''}><title>${esc(label||'cites')}</title></path>`)
  }
  g.cases.forEach(c=>{if(c.source&&at.has(c.source))line(c.id,c.source,'cites','')})
  activeLinks(g).forEach(l=>line(l.from,l.to,l.byRule?'rule':{'Depends on':'depends','Supports':'supports','Contradicts':'against'}[l.type]||'',l.type.toLowerCase()))
  const box=(id,kind,top,title,note,warn)=>{
    const [x,y]=at.get(id),a=[...title],first=cut(title,30).length<title.length?a.slice(0,30).join('').replace(/\s+\S*$/,''):title,rest=title.slice(first.length).trim()
    return `<g class="node ${kind}${warn?' warn':''}${id===shownClaim?' on':''}" ${kind==='claim'?`tabindex="0" role="button" data-claim="${esc(id)}" aria-label="${esc(title+'. '+note)}"`:''} transform="translate(${x} ${y})"><title>${esc(title)}</title><rect width="${W}" height="${H}" rx="6"/><text class="top" x="12" y="17">${esc(top)}</text><text x="12" y="35">${esc(first)}</text><text x="12" y="50">${esc(cut(rest,30))}</text><text class="note" x="12" y="64">${esc(cut(note,38))}</text></g>`
  }
  const inset=activeLinks(g).some(l=>at.get(l.from)[0]===at.get(l.to)[0])?GX*.6:0,wide=cols*(W+GX)-GX+8+inset,tall=(high+.5)*(H+GY)
  $('#graphMap').innerHTML=`<div class="graph-scroll"><svg width="${wide}" height="${tall}" viewBox="${-inset} 0 ${wide} ${tall}" role="group" aria-label="Map of papers and claims"><defs><marker id="tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" fill="context-stroke"/></marker></defs>${lines.join('')}${sources.map(s=>box(s.id,'source','PAPER',s.title,'')).join('')}${g.cases.map(c=>{
    if(c.byRule)return box(c.id,'source','AXIOM A0',claimOf(c),'By rule. Not stated by a paper')
    const why=caseReason(graph,c.id),differ=conflictsOf(g,c.id).filter(x=>!x.ruling).length,again=currentReadings(g,c.id).filter(r=>staleReason(g,r)).length,levels=new Set(currentReadings(g,c.id).filter(live).map(r=>r.level)).size
    return box(c.id,'claim',isAxiom(c)?'AXIOM '+axiomName(g,c):'CLAIM',claimOf(c),[why?(why.startsWith('Circular')?'Circular support':'Recheck claim'):'',differ?differ+' differ':'',again?again+' to recheck':'',levels+' of 13 levels'].filter(Boolean).join(' · '),why||differ||again)
  }).join('')}</svg></div><p class="map-key">${[['depends','Depends on'],['supports','Supports'],['against','Contradicts'],...(g.links.some(l=>l.byRule)?[['rule','Rests on A0 by rule']]:[])].map(([k,n])=>`<span><svg width="34" height="8" aria-hidden="true"><path class="edge ${k}" d="M0 4H34"/></svg>${n}</span>`).join('')}</p>`
}
// Set axioms aside and see which claims go with them.
function drawAxioms(){
  const g=topDown?grounded(graph):graph,list=axiomsOf(g),others=g.cases.filter(c=>!isAxiom(c)),view=$('#axiomView')
  for(const id of aside)if(!list.some(a=>a.id===id))aside.delete(id)
  const off=[...aside],name=id=>axiomName(g,byId(g.cases,id)),hit=others.map(c=>[c,without(g,c.id,off)])
  view.innerHTML=`<h2>Axioms</h2><p>An axiom is granted, not shown. A paper may have several. Set one aside to see which claims go with it. This follows the links people recorded. It does not judge whether they are right.</p>
  <fieldset class="way"><legend>Direction</legend><label class="tick"><input type="radio" name="way" value="top"${topDown?' checked':''}> Top-down. Every axiom rests on A0, “God Is”</label><label class="tick"><input type="radio" name="way" value="bottom"${topDown?'':' checked'}> Bottom-up. Only the links people recorded</label></fieldset>
  ${list.length?`<div class="graph-scroll"><table class="lanes axioms"><thead><tr><th scope="col">Claim</th><th scope="col">${off.length?'Without '+off.map(name).join(' and '):'With every axiom'}</th>${list.map(a=>`<th scope="col"><b>${axiomName(g,a)}</b><span>${esc(claimOf(a))}</span><label class="tick"><input type="checkbox" data-aside="${esc(a.id)}"${aside.has(a.id)?' checked':''}> Set aside</label></th>`).join('')}</tr></thead><tbody>${hit.map(([c,x])=>`<tr class="${x.state==='falls'?'differ':''}"><th scope="row">${esc(claimOf(c))}</th><td>${{falls:'<b>Loses what it needs</b>',weaker:'Loses some support',same:off.length?'Unaffected':'—'}[x.state]}</td>${list.map(a=>`<td>${needsOf(g,c.id).has(a.id)?'<b>Needs it</b>':reach(g,c.id).has(a.id)?'Supported by it':'<span>No link</span>'}</td>`).join('')}</tr>`).join('')}<tr><th scope="row">Claims that need it</th><td>${off.length?hit.filter(([,x])=>x.state==='falls').length+' lose what they need':''}</td>${list.map(a=>`<td><b>${others.filter(c=>needsOf(g,c.id).has(a.id)).length} of ${others.length}</b></td>`).join('')}</tr></tbody></table></div>${off.includes(rootOf(g)?.id)&&topDown&&list.length>1?`<p>Without A0, ${list.filter(a=>!isGodIs(a)).map(a=>axiomName(g,a)).join(', ')} lose${list.length===2?'s its':' their'} ground as well.</p>`:''}${axiomNotes(graph).map(x=>`<p class="recheck">${esc(x)}</p>`).join('')}`:'<p>No axioms granted yet. Open a claim and choose Grant as axiom.</p>'}
  <div class="actions"><button class="btn" id="axiomPilot">Show several axioms on one paper</button></div>`
  $('#axiomPilot').onclick=async()=>{try{const text=await addToGraph(AXIOM_PILOT);aside.clear();drawGraph();says(text.startsWith('Already')?text:'Four axioms and five claims added from one paper.')}catch(err){says(err.message)}}
}
function drawClaim(){
  const g=graph,c=byId(g.cases,shownClaim),view=$('#claimView')
  view.hidden=!c
  if(!c)return
  const now=currentReadings(g,c.id),lanes=[],differ=conflictsOf(g,c.id),why=caseReason(g,c.id)
  for(const r of now)if(!lanes.some(l=>sameLane(l,r)))lanes.push(r)
  const links=activeLinks(g).filter(l=>l.from===c.id||l.to===c.id),paperOf=byId(g.sources,c.source)
  view.innerHTML=`<div class="kicker">${isAxiom(c)?'Axiom '+axiomName(g,c)+' · granted, not shown':'Claim'}</div><h2>${esc(claimOf(c))}</h2>
  ${paperOf?`<p>From ${esc(paperOf.title)}${c.span?.quote&&c.span.quote!==claimOf(c)?' · “'+esc(cut(c.span.quote,200))+'”':''}</p>`:'<p>No paper is attached to this claim.</p>'}
  ${why?`<p class="recheck">${esc(why)}.</p>`:''}
  ${links.map(l=>`<p>${l.from===c.id?esc(l.type)+' “'+esc(claimOf(byId(g.cases,l.to)))+'”':'“'+esc(claimOf(byId(g.cases,l.from)))+'” '+esc(l.type.toLowerCase())+' this'}${l.reason?' · '+esc(l.reason):''}${l.reviewer?' · '+esc(l.reviewer):''} <button class="btn small" data-unlink="${esc(l.id)}">Withdraw link</button></p>`).join('')}
  <div class="actions"><button class="btn primary" id="claimAnswer">Answer in SPINE</button><button class="btn" id="claimGrant">${isAxiom(c)?'Stop granting':'Grant as axiom'}</button><button class="btn" id="claimWords">Check words</button><button class="btn" id="claimPrint">Print this claim</button><button class="btn" id="graphPrint">Print every claim</button></div>
  ${lanes.length?`<div class="graph-scroll"><table class="lanes"><thead><tr><th scope="col">Level</th>${lanes.map(l=>`<th scope="col"><b>${esc(l.reader)}</b><span>${esc(bitName(bitOf(g,l)))}</span></th>`).join('')}</tr></thead><tbody>${LEVEL_NAMES.map((name,i)=>{
    const clash=differ.find(x=>x.level===i+1)
    return `<tr class="${clash?clash.ruling?'ruled':'differ':''}"><th scope="row"><i>${String(i+1).padStart(2,'0')}</i> ${name}${clash?`<button class="btn small" data-clash="${i+1}">${clash.ruling?'Ruled':'Findings differ'}</button>`:''}</th>${lanes.map(l=>{
      const r=now.findLast(x=>x.level===i+1&&sameLane(x,l))
      if(!r||!live(r))return `<td class="gap">${r?'Withdrawn':'No answer'}</td>`
      const again=staleReason(g,r)
      return `<td><button data-reading="${esc(r.id)}" class="${r.id===shownReading?'on':''}">${r.status?`<b>${esc(r.status)}</b>`:''}<span>${esc(cut(r.answer,110))}</span>${again?`<em>Recheck · ${esc(again)}</em>`:''}</button></td>`
    }).join('')}</tr>`}).join('')}</tbody></table></div>`:'<p>No answers yet.</p>'}<div id="readingView"></div>`
  $('#claimAnswer').onclick=()=>openClaim(c.id)
  $('#claimGrant').onclick=()=>{try{const on=!isAxiom(c);grant(graph,c,on,drafts[1].reviewer);saveGraph();drawGraph();says(on?'Granted as '+axiomName(graph,c)+'.':'No longer granted. It is now a claim that needs support.')}catch(err){says(err.message)}}
  $('#claimWords').onclick=()=>{checkWords(graph,c,allBits().findLast(b=>b.method==='words'));saveGraph();drawGraph()}
  $('#claimPrint').onclick=()=>{nav('print');prepare({...graph,only:c.id})}
  $('#graphPrint').onclick=()=>{nav('print');prepare(graph)}
}
function drawReading(){
  const g=graph,r=byId(g.readings,shownReading),box=$('#readingView')
  if(!box)return
  if(!r||r.case!==shownClaim){box.innerHTML='';return}
  const past=[];for(let x=r;x;x=byId(g.readings,x.replaces))past.push(x)
  const bit=bitOf(g,r),row=(k,v)=>v?`<dt>${k}</dt><dd>${esc(v)}</dd>`:''
  box.innerHTML=`<div class="reading"><div class="kicker">${String(r.level).padStart(2,'0')} · ${LEVEL_NAMES[r.level-1]}</div><p class="asked">${esc(r.question)}</p><p class="said">${esc(r.answer)}</p><dl>
  ${row('Finding',r.status||'Not recorded')}${row('Reader',r.reader+' · '+r.kind)}${row('Question set',bitName(bit)+(bit?' · '+bit.digest.slice(0,12):'')+(r.edited?' · question edited':''))}${row('Paper',r.span?.quote?'“'+r.span.quote+'”'+(r.span.ambiguous?' · appears more than once':' · characters '+r.span.start+' to '+r.span.end):'')}
  ${row('Relied on',r.depends_on.map(id=>byId(g.readings,id)).map(x=>LEVEL_NAMES[x.level-1]).join(', ')||'No earlier answers')}${row('Note',r.reason)}${row('Recorded',when(r.time)+' · '+r.id)}</dl>
  ${past.length>1?`<details><summary>${past.length-1} earlier ${past.length===2?'version':'versions'}</summary>${past.slice(1).map(x=>`<p><b>${when(x.time)}</b> ${esc(x.status)}<br>${esc(x.answer||'Withdrawn')}</p>`).join('')}</details>`:''}
  <form id="withdraw"><div class="split"><label>Your name<input class="input" name="reviewer" required></label><label>Reason<input class="input" name="reason" required></label></div><button class="btn">Withdraw this answer</button></form></div>`
  $('#withdraw').onsubmit=e=>{
    e.preventDefault()
    const f=new FormData(e.target),name=f.get('reviewer').trim(),reason=f.get('reason').trim()
    if(!name||!reason)return
    addReading(g,{case:r.case,level:r.level,bit:r.bit,question:r.question,edited:r.edited,lane:r.lane,reader:r.reader,kind:r.kind,answer:'',status:'Withdrawn',reason:'Withdrawn by '+name+'. '+reason})
    shownReading='';saveGraph();drawGraph();says('Answer withdrawn. Later answers that relied on it are marked for recheck.')
  }
}
function drawClash(level){
  const x=conflictsOf(graph,shownClaim).find(x=>x.level===level),box=$('#readingView')
  if(!x)return
  shownReading=''
  box.innerHTML=`<div class="reading"><div class="kicker">${LEVEL_NAMES[level-1]} · findings differ</div>${x.readings.map(r=>`<p><b>${esc(r.status)}</b> · ${esc(r.reader)} · ${esc(bitName(bitOf(graph,r)))}<br><span class="asked">${esc(r.question)}</span><br>${esc(r.answer)}</p>`).join('')}
  ${new Set(x.readings.map(r=>r.question)).size>1?'<p>These answers were given to different questions. Check whether they really disagree.</p>':''}
  ${x.ruling?`<p class="said">${esc(x.ruling.decision)} · ${esc(x.ruling.reviewer)}. ${esc(x.ruling.reason)}</p>`:''}
  <form id="rule"><label>Ruling<select class="select" name="decision">${x.readings.map(r=>`<option>${esc(cut(r.reader,40)+' stands: '+r.status)}</option>`).join('')}<option>Different questions, both stand</option><option>Left open</option></select></label><div class="split"><label>Your name<input class="input" name="reviewer" required></label><label>Reason<input class="input" name="reason" required></label></div><button class="btn primary">Record ruling</button></form></div>`
  $('#rule').onsubmit=e=>{
    e.preventDefault()
    const f=new FormData(e.target)
    try{addRuling(graph,{case:x.case,level,between:x.ids,decision:f.get('decision'),reviewer:f.get('reviewer'),reason:f.get('reason')});saveGraph();drawGraph();says('Ruling recorded. Both findings stay in the graph.')}catch(err){says(err.message)}
  }
}
function drawGraph(){
  const g=graph
  if(!byId(g.cases,shownClaim))shownClaim=(g.cases.find(c=>c.id===current.case)||g.cases[0])?.id||''
  drawMap();drawAxioms();drawClaim();drawReading()
  $('#linkBox').hidden=g.cases.length<2
  for(const k of ['from','to'])$('#linkForm').elements[k].innerHTML=g.cases.map(c=>`<option value="${esc(c.id)}">${esc(cut(claimOf(c),80))}</option>`).join('')
  const log=[...g.readings.map(r=>[r.time,r.reader,(r.status==='Withdrawn'?'Withdrew ':r.replaces?'Revised ':'Answered ')+LEVEL_NAMES[r.level-1]+' · '+claimOf(byId(g.cases,r.case))+' · '+bitName(bitOf(g,r))]),
    ...g.links.map(l=>[l.time,l.reviewer||'Imported','Linked “'+claimOf(byId(g.cases,l.from))+'” '+l.type.toLowerCase()+' “'+claimOf(byId(g.cases,l.to))+'”']),
    ...g.links.filter(l=>l.withdrawn).map(l=>[l.withdrawn.time,'','Withdrew link “'+claimOf(byId(g.cases,l.from))+'” '+l.type.toLowerCase()+' “'+claimOf(byId(g.cases,l.to))+'”']),
    ...g.cases.flatMap(c=>(c.granted||[]).map(x=>[x.time,x.reviewer||'Reviewer not named',(x.on?'Granted “':'Stopped granting “')+claimOf(c)+'” as an axiom'])),
    ...g.rulings.map(x=>[x.time,x.reviewer,'Ruled on '+LEVEL_NAMES[x.level-1]+' · '+x.decision]),...g.events.map(e=>[e.time,e.kind,e.text])].sort((a,b)=>String(b[0]).localeCompare(String(a[0])))
  $('#graphTrail').innerHTML=(log.slice(0,300).map(([t,who,what])=>`<p><b>${when(t)}</b> ${esc(who)}<br>${esc(what)}</p>`).join('')||'<p>Nothing logged yet.</p>')+(log.length>300?`<p>${log.length-300} older entries are in the downloaded file.</p>`:'')
  if(graphUnsaved)says('This browser is not keeping the graph. Download it before you close the page.')
}
graphPage.addEventListener('click',e=>{
  const t=e.target.closest('[data-claim],[data-reading],[data-clash],[data-unlink]')
  if(!t)return
  if(t.dataset.claim){shownClaim=t.dataset.claim;shownReading='';drawGraph()}
  if(t.dataset.reading){shownReading=t.dataset.reading;drawClaim();drawReading();$('#readingView').scrollIntoView({block:'nearest'})}
  if(t.dataset.clash){drawClash(Number(t.dataset.clash));$('#readingView').scrollIntoView({block:'nearest'})}
  if(t.dataset.unlink&&confirm('Withdraw this link? It stays in the log.')){byId(graph.links,t.dataset.unlink).withdrawn={time:new Date().toISOString()};saveGraph();drawGraph()}
})
graphPage.addEventListener('change',e=>{if(e.target.name==='way'){topDown=e.target.value==='top';drawMap();drawAxioms();$('[name=way]:checked').focus();return}const id=e.target.dataset.aside;if(!id)return;e.target.checked?aside.add(id):aside.delete(id);drawAxioms();$('[data-aside="'+id+'"]').focus()})
graphPage.addEventListener('keydown',e=>{if(e.target.matches('[data-claim]')&&['Enter',' '].includes(e.key)){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))}})
$('#graphAdd').onclick=()=>$('#graphFile').click()
$('#graphFile').onchange=async e=>{
  const files=[...e.target.files];e.target.value=''
  if(!files.length)return
  try{const text=await addToGraph(...await Promise.all(files.map(async f=>JSON.parse(await f.text()))));drawGraph();says(text)}
  catch(err){says('Nothing was added. '+(err instanceof SyntaxError?'One file is not valid JSON.':err.message))}
}
$('#graphPilot').onclick=async()=>{
  try{const text=await addToGraph(...PILOT);shownClaim=(await wholePaper(emptyGraph(),PILOT[0].run.title,PILOT[0].run.paper)).c.id;drawGraph();says(text+' One paper, two question sets.')}
  catch(err){says(err.message)}
}
$('#graphSave').onclick=()=>{logAll();exportRun(graph,'ORBITS-graph')}
$('#graphNodes').onclick=()=>{logAll();exportRun(graphView(graph),'ORBITS-nodes-and-edges')}
$('#graphClear').onclick=()=>{
  if(!confirm('Clear the whole graph from this browser? Download it first to keep it. Your SPINE drafts stay.'))return
  for(const k of LISTS)graph[k].length=0
  saveGraph(true);shownClaim=shownReading='';drawGraph();says('Graph cleared.')
}
$('#claimForm').onsubmit=async e=>{
  e.preventDefault()
  const f=Object.fromEntries(new FormData(e.target)),text=f.text,quote=f.quote.trim(),form=e.target
  if(!f.claim.trim())return
  if(quote&&!text.includes(quote)){says('That passage is not in the paper text. Copy it exactly.');return}
  const s=text.trim()?addSource(graph,{title:f.title.trim(),text,sha256:await digestText(text)}):null
  const made=addCase(graph,{claim:f.claim.trim(),source:s?.id||null,span:s?placeQuote(text,quote):null})
  shownClaim=made.id;let note='Claim added.'
  if(f.axiom)try{grant(graph,made,true,drafts[1].reviewer);note='Granted as '+axiomName(graph,made)+'.'}catch(err){note='Claim added, but not as an axiom. '+err.message}
  shownReading='';saveGraph();form.reset();drawGraph();says(note)
}
$('#linkForm').onsubmit=e=>{
  e.preventDefault()
  const f=Object.fromEntries(new FormData(e.target))
  try{addLink(graph,f);saveGraph();drawGraph();says(isCircular(graph,f.from)?'Link added. These claims now support each other in a circle, so neither is established by the other.':'Link added.')}
  catch(err){says(err.message)}
}
const navBefore=nav
nav=function(view,...rest){if(view==='graph'){logAll();drawGraph()}return navBefore(view,...rest)}
if(location.hash==='#graph')nav('graph',false)

// The working pages stay in view. The reference pages from the original workbench sit behind one button.
{
  const row=$('#primary-nav'),main=['guided','simulation','spine','graph','print'],ref=document.createElement('div'),more=document.createElement('button')
  ref.id='refNav';ref.className='shell';ref.hidden=true;ref.setAttribute('role','group');ref.setAttribute('aria-label','Reference pages')
  more.id='moreNav';more.type='button';more.textContent='Reference';more.setAttribute('aria-controls','refNav')
  for(const b of [...row.querySelectorAll('.nav-btn')])if(!main.includes(b.dataset.nav))ref.append(b)
  row.append(more);row.after(ref)
  const show=open=>{ref.hidden=!open;more.setAttribute('aria-expanded',open)}
  more.onclick=()=>show(ref.hidden)
  // A reference page keeps its row open, so the current page is always marked.
  const mark=()=>{const on=!!ref.querySelector('.nav-btn.on');more.classList.toggle('on',on);show(on)}
  new MutationObserver(mark).observe(row.querySelector('.nav-btn'),{attributes:true,attributeFilter:['class']})
  new MutationObserver(mark).observe(ref,{attributes:true,attributeFilter:['class'],subtree:true})
  mark()
  // Inside Research Studio these pages are the reading room, so they need a door to the analysis.
  if(location.pathname.startsWith('/guide/')){
    const door=document.createElement('a')
    door.id='toStudio';door.href='/#new';door.textContent='Analyze a paper →'
    more.before(door)
  }
}
