// The shared graph. Every app's answers become readings here. Readings are only added, never edited:
// a revision is a new reading that names the one it replaces. Nodes and edges are worked out from
// these lists each time, so the picture cannot drift from the record.
const GRAPH='orbits.graph.v1',LISTS=['sources','cases','links','bits','readings','rulings','events']
const FINDINGS=['Resolved','Partial','Unresolved','Not discussed','Contested','Conditional','Outside scope']
// Findings conflict only inside one vocabulary. “Broken” and “Resolved” answer different questions.
const VOCABULARIES=[FINDINGS,['Supported','Conditional','Broken','Outside scope']]
const clash=(a,b)=>a.status!==b.status&&VOCABULARIES.some(v=>v.includes(a.status)&&v.includes(b.status))
const PEERS=[9,10,11]
const emptyGraph=()=>({schema:GRAPH,...Object.fromEntries(LISTS.map(k=>[k,[]]))})
const newId=prefix=>prefix+[...crypto.getRandomValues(new Uint8Array(6))].map(b=>b.toString(16).padStart(2,'0')).join('')
const byId=(list,id)=>list.find(x=>x.id===id)
const claimOf=c=>c.wordings.at(-1).text||'Untitled claim'
const bitName=b=>b?b.name+' v'+b.version:'Question set not recorded'
const bitOf=(g,r)=>g.bits.find(b=>b.digest===r.bit)

function addSource(g,{title,text,sha256,time}){
  let s=g.sources.find(x=>x.sha256===sha256)
  if(!s)g.sources.push(s={id:newId('S'),title:title||'Untitled source',text,sha256,time:time||new Date().toISOString()})
  return s
}
// origin lets the same claim arrive twice, for example from two reviews of one paper, and stay one node.
function addCase(g,{claim,source=null,span=null,origin='',id,time}){
  const known=origin&&g.cases.find(c=>c.origin===origin)
  if(known)return known
  const c={id:id||newId('C'),wordings:[{text:claim,time:time||new Date().toISOString()}],source,span,origin}
  g.cases.push(c)
  return c
}
function reword(g,c,text){
  if(c.wordings.at(-1).text===text)return
  // Nothing has been answered under this wording yet, so there is nothing to preserve.
  if(!g.readings.some(r=>r.case===c.id&&r.wording===c.wordings.length-1))c.wordings[c.wordings.length-1].text=text
  else c.wordings.push({text,time:new Date().toISOString()})
}
function useBit(g,bit){if(!g.bits.some(b=>b.digest===bit.digest))g.bits.push(JSON.parse(JSON.stringify(bit)))}

const replacedIds=g=>new Set(g.readings.map(r=>r.replaces).filter(Boolean))
function currentReadings(g,caseId){
  const gone=replacedIds(g)
  return g.readings.filter(r=>!gone.has(r.id)&&(!caseId||r.case===caseId))
}
const live=r=>r.answer.trim()&&r.status!=='Withdrawn'
const before=(a,b)=>a<b&&!(PEERS.includes(a)&&PEERS.includes(b))
// One lane is one reader working through one claim with one bit.
const sameLane=(a,b)=>a.lane===b.lane&&a.case===b.case&&a.bit===b.bit
function addReading(g,f){
  if(f.id&&byId(g.readings,f.id))return null
  const c=byId(g.cases,f.case)
  if(!c)throw Error('Unknown claim')
  const mine=currentReadings(g,f.case).filter(r=>sameLane(r,f)),old=mine.findLast(r=>r.level===f.level)
  if(!old&&!f.answer.trim())return null
  const r={id:f.id||newId('R'),time:f.time||new Date().toISOString(),case:f.case,wording:f.wording??c.wordings.length-1,level:f.level,
    bit:f.bit,question:f.question||'',edited:!!f.edited,lane:f.lane,reader:f.reader,kind:f.kind||'Person',
    answer:f.answer,status:f.answer.trim()?f.status||'':'Withdrawn',span:f.span||null,direction:f.direction||'',
    depends_on:mine.filter(x=>before(x.level,f.level)&&live(x)).map(x=>x.id),replaces:old?.id||null,reason:f.reason||''}
  if(old&&!f.confirm&&['answer','status','question','wording'].every(k=>old[k]===r[k]))return null
  g.readings.push(r)
  return r
}
// Why a reading needs another look, or an empty string when it stands on what it saw.
function staleReason(g,r){
  if(!live(r))return ''
  const c=byId(g.cases,r.case)
  if(r.wording<c.wordings.length-1)return 'The claim was reworded'
  const saw=r.depends_on.map(id=>byId(g.readings,id)).filter(Boolean)
  const now=currentReadings(g,r.case).filter(x=>sameLane(x,r)&&before(x.level,r.level))
  for(const x of now){
    const then=saw.find(s=>s.level===x.level)
    if((then?.answer??'')!==(live(x)?x.answer:''))return LEVEL_NAMES[x.level-1]+(live(x)?' changed':' was withdrawn')
  }
  return ''
}

const activeLinks=g=>g.links.filter(l=>!l.withdrawn)
// Both types run from the claim that leans to the claim it leans on.
const leans=g=>activeLinks(g).flatMap(l=>l.type==='Depends on'?[[l.from,l.to]]:l.type==='Supports'?[[l.to,l.from]]:[])
function reach(g,start){
  const seen=new Set(),todo=[start],edges=leans(g)
  while(todo.length){const at=todo.pop();for(const [a,b] of edges)if(a===at&&!seen.has(b)){seen.add(b);todo.push(b)}}
  return seen
}
const isCircular=(g,id)=>reach(g,id).has(id)
const snapshotOf=(g,id)=>({wording:byId(g.cases,id).wordings.length-1,
  answers:Object.fromEntries(currentReadings(g,id).filter(live).map(r=>[r.lane+'/'+r.bit+'/'+r.level,r.answer]))})
function addLink(g,{from,to,type,reviewer,reason,id,time}){
  if(from===to)throw Error('Choose two different claims.')
  if(id&&byId(g.links,id))return
  if(activeLinks(g).some(l=>l.from===from&&l.to===to&&l.type===type))throw Error('That link is already recorded.')
  g.links.push({id:id||newId('L'),time:time||new Date().toISOString(),from,to,type,reviewer,reason,status:'Proposed',saw:snapshotOf(g,type==='Supports'?from:to)})
}
// A claim is flagged when anything it leans on changed after the link was made, at any distance.
function caseReason(g,id){
  if(isCircular(g,id))return 'Circular support. This claim leans on itself'
  for(const at of [id,...reach(g,id)])for(const l of activeLinks(g)){
    const [a,b]=l.type==='Depends on'?[l.from,l.to]:l.type==='Supports'?[l.to,l.from]:[]
    if(a!==at)continue
    const now=snapshotOf(g,b),name='“'+claimOf(byId(g.cases,b)).slice(0,60)+'”'
    if(now.wording!==l.saw.wording)return name+' was reworded'
    if(Object.entries(l.saw.answers).some(([k,v])=>now.answers[k]!==v))return name+' changed after it was linked'
  }
  return ''
}
// Different findings at one level. Free text is not compared, so only recorded findings can conflict.
function conflictsOf(g,caseId){
  const out=[]
  for(const c of caseId?[byId(g.cases,caseId)]:g.cases)for(let level=1;level<=13;level++){
    const with_=currentReadings(g,c.id).filter(r=>r.level===level&&live(r)).filter((r,i,all)=>all.some(x=>clash(r,x)))
    if(!with_.length)continue
    const ids=with_.map(r=>r.id).sort(),ruling=g.rulings.findLast(x=>x.case===c.id&&x.level===level&&x.between.join()===ids.join())
    out.push({case:c.id,level,readings:with_,ids,ruling})
  }
  return out
}
function addRuling(g,x){
  if(!x.reviewer.trim()||!x.reason.trim())throw Error('Give your name and a reason.')
  g.rulings.push({id:newId('D'),time:new Date().toISOString(),case:x.case,level:x.level,between:[...x.between].sort(),decision:x.decision,reviewer:x.reviewer.trim(),reason:x.reason.trim()})
}

function runWords(bit,text){
  const terms=bit.terms.flatMap(t=>t.words.map(w=>({...t,word:w}))).sort((a,b)=>b.word.length-a.word.length),used=[],hits=new Map()
  for(const t of terms){
    const find=new RegExp('(?<![\\p{L}\\p{N}_])'+t.word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replaceAll("'","['’]").replace(/\s+/g,'\\s+')+'(?![\\p{L}\\p{N}_])','giu')
    for(const m of text.matchAll(find)){
      const a=m.index,b=a+m[0].length
      // A longer phrase owns its words. The same word may still belong to two groups.
      if(used.some(([x,y])=>a<y&&b>x&&y-x>b-a))continue
      used.push([a,b])
      const key=t.group+'|'+t.word
      hits.set(key,{...t,at:[...(hits.get(key)?.at||[]),a]})
    }
  }
  const rows=[...hits.values()].sort((a,b)=>a.at[0]-b.at[0])
  return rows.length?rows.map(h=>'“'+h.word+'” ×'+h.at.length+' · '+h.group+' · '+h.question).join('\n'):'No listed word was found. That does not show the wording is clear.'
}

function checkGraph(g){
  if(g?.schema!==GRAPH)throw Error('Expected an ORBITS graph file.')
  for(const k of LISTS)if(!Array.isArray(g[k])||g[k].some(x=>!x||typeof x!=='object'))throw Error('The graph file is missing its '+k+'.')
  for(const k of LISTS.filter(k=>k!=='bits')){
    const ids=g[k].map(x=>x.id)
    if(ids.some(x=>typeof x!=='string'||!/^[\w.:-]+$/.test(x))||new Set(ids).size!==ids.length)throw Error('The graph file has a missing or repeated ID in '+k+'.')
  }
  const has=(list,id)=>!!byId(g[list],id),str=(x,...keys)=>keys.every(k=>typeof x[k]==='string')
  for(const s of g.sources)if(!str(s,'title','text','sha256'))throw Error('Source '+s.id+' is incomplete.')
  for(const c of g.cases)if(!Array.isArray(c.wordings)||!c.wordings.length||c.wordings.some(w=>typeof w?.text!=='string')||c.source&&!has('sources',c.source))throw Error('Claim '+c.id+' is incomplete.')
  for(const b of g.bits)if(bitProblem(b)||typeof b.digest!=='string')throw Error('A question set in this file does not fit the 13 levels.')
  for(const r of g.readings){
    if(!has('cases',r.case)||!Number.isInteger(r.level)||r.level<1||r.level>13||!str(r,'answer','status','lane','reader','question','time')||!Array.isArray(r.depends_on)||!Number.isInteger(r.wording)
      ||r.depends_on.some(x=>!has('readings',x))||r.replaces&&!has('readings',r.replaces)||r.bit&&!g.bits.some(b=>b.digest===r.bit))throw Error('Reading '+r.id+' is incomplete or points to something missing.')
  }
  for(const l of g.links)if(!has('cases',l.from)||!has('cases',l.to)||!str(l,'type')||typeof l.saw?.answers!=='object')throw Error('Link '+l.id+' points to a missing claim.')
  for(const x of g.rulings)if(!has('cases',x.case)||!Array.isArray(x.between)||!str(x,'decision','reviewer','reason'))throw Error('Ruling '+x.id+' is incomplete.')
  for(const e of g.events)if(!str(e,'text','time'))throw Error('Event '+e.id+' is incomplete.')
}
// Adds what is new. The same ID with different content is refused, since records are never edited.
function mergeGraph(g,other){
  checkGraph(other)
  const same=(a,b)=>JSON.stringify(sortKeys(a))===JSON.stringify(sortKeys(b)),add=[]
  for(const k of LISTS)for(const x of other[k]){
    const mine=k==='bits'?g.bits.find(b=>b.digest===x.digest):byId(g[k],x.id)
    if(!mine)add.push([g[k],x])
    else if(k==='cases'){if(x.wordings.length>mine.wordings.length)add.push([mine.wordings,...x.wordings.slice(mine.wordings.length)])}
    else if(k==='links'){if(x.withdrawn&&!mine.withdrawn)add.push([mine,x.withdrawn])}
    else if(k!=='bits'&&!same(mine,x))throw Error('This file changes '+x.id+', which is already recorded. Nothing was added.')
  }
  for(const [to,...items] of add)Array.isArray(to)?to.push(...JSON.parse(JSON.stringify(items))):to.withdrawn=items[0]
  return add.length
}

// Nodes and edges in the same shape the Atlas trail exports: source, kind, target.
function graphView(g){
  const nodes=[],edges=[],node=(id,type,title,more={})=>nodes.push({id,type,title,...more}),edge=(source,kind,target)=>edges.push({source,kind,target})
  g.sources.forEach(s=>node(s.id,'source',s.title,{sha256:s.sha256}))
  g.bits.forEach(b=>node('bit:'+b.digest.slice(0,12),'bit',bitName(b),{digest:b.digest}))
  g.cases.forEach(c=>{node(c.id,'claim',claimOf(c),{claim:claimOf(c),recheck:caseReason(g,c.id)});if(c.source)edge(c.id,'cites',c.source)})
  const gone=replacedIds(g)
  g.readings.forEach(r=>{
    node(r.id,'reading',LEVEL_NAMES[r.level-1]+' · '+r.reader,{level:r.level,answer:r.answer,status:r.status,time:r.time,current:!gone.has(r.id),recheck:gone.has(r.id)?'':staleReason(g,r)})
    edge(r.id,'reads',r.case)
    if(r.bit)edge(r.id,'used bit','bit:'+r.bit.slice(0,12))
    r.depends_on.forEach(id=>edge(r.id,'depends on',id))
    if(r.replaces)edge(r.id,'replaces',r.replaces)
  })
  activeLinks(g).forEach(l=>edge(l.from,l.type.toLowerCase(),l.to))
  conflictsOf(g).forEach(x=>x.readings.forEach((a,i)=>x.readings.slice(i+1).forEach(b=>{if(clash(a,b))edge(a.id,'conflicts with',b.id)})))
  g.rulings.forEach(x=>{node(x.id,'ruling',x.decision,{reviewer:x.reviewer,reason:x.reason,time:x.time});x.between.forEach(id=>edge(x.id,'rules on',id))})
  g.events.forEach(e=>node(e.id,'event',e.text,{time:e.time}))
  return {schema:'orbits.graph.view.v1',nodes,edges}
}
