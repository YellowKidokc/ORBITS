// Turn a saved file from any ORBITS app into graph entries. IDs come from the content, so loading
// the same file twice adds nothing.
const stamp=async(...parts)=>(await digestText(JSON.stringify(parts))).slice(0,16)
// Locate a quotation by code points. A quotation found twice is marked, not guessed.
function placeQuote(text,quote){
  if(!quote)return null
  const at=text.indexOf(quote)
  if(at<0)return null
  if(text.indexOf(quote,at+1)>=0)return {quote,ambiguous:true}
  const start=[...text.slice(0,at)].length
  return {quote,start,end:start+[...quote].length}
}
async function wholePaper(g,title,text){
  const sha256=await digestText(text),s=addSource(g,{title,text,sha256})
  const c=addCase(g,{claim:'Whole paper · '+s.title,source:s.id,origin:'paper:'+sha256,id:'C'+sha256.slice(0,12)})
  c.whole=true
  return {s,c}
}
// Older files hold only the questions. Match them to a known set, or record them as an unlisted one.
async function bitFor(list,given){
  if(given)return addBit(given)
  const flat=b=>b.levels.map(l=>l.questions.join(' ')).join('\n'),known=allBits().find(b=>b.kind==='questions'&&flat(b)===list.join('\n'))
  if(known)return known
  return addBit({schema:'orbits.bit.v1',id:'unlisted-'+await stamp(list),version:'1',name:'Unlisted questions',note:'Taken from an imported review.',kind:'questions',
    levels:spine.levels.map(({order,label},i)=>({order,label,questions:[list[i]]}))})
}
async function dualToGraph(g,{run,rows}){
  if(rows.length!==13||typeof run.paper!=='string')throw Error('This independent review file is incomplete.')
  const {s,c}=await wholePaper(g,words(run.title),run.paper),bit=await bitFor(rows.map(r=>words(r.question)),run.bit)
  useBit(g,bit)
  const add=(r,x)=>addReading(g,{case:c.id,wording:0,level:r.step,bit:bit.digest,question:words(r.question),time:run.created?.replace(' ','T')+'Z',...x})
  for(const r of rows)for(const [k,name] of [['Cues','Python A'],['Relations','Python B'],['AI',words(run.provider)]]){
    const x=r.readers?.[k];if(!x||x.error)continue
    const seen=k==='AI'?'':/^(Marker found|No marker)$/.test(x.paper)?x.paper:/^(Not discussed|Unreviewed)$/.test(x.paper)?'No marker':'Marker found'
    add(r,{id:'R'+await stamp(run.id,r.step,k),lane:'review:'+run.id+':'+k,kind:k==='AI'?'AI':'Method',reader:name+(k==='AI'?'':' · word match'),
      status:k==='AI'&&FINDINGS.includes(x.paper)?x.paper:'',span:placeQuote(s.text,x.quote),
      answer:paragraphs([seen,k==='AI'&&x.reason,k==='AI'&&'Wider evidence: '+x.external+'. Paper’s duty: '+x.duty+'.',k==='AI'&&x.need&&'Still needed: '+x.need])})
  }
  // Each ruling is a revision of that reviewer's reading, in the order they were made.
  const state={},rulings=rows.flatMap(r=>(r.rulings||[]).map(x=>[r,x])).sort((a,b)=>a[1].id-b[1].id)
  for(const [r,x] of rulings){
    const mine=state[x.reviewer+r.step]??={};mine[x.axis]=x
    add(r,{id:'R'+await stamp(run.id,'ruling',x.id),time:x.created.replace(' ','T')+'Z',lane:'review:'+run.id+':person:'+await stamp(x.reviewer),reader:x.reviewer,
      status:FINDINGS.includes(mine.paper?.value)?mine.paper.value:'',reason:x.reason,
      answer:Object.entries({paper:'In paper',external:'Wider evidence',duty:'Paper’s duty'}).filter(([k])=>mine[k]).map(([k,n])=>n+': '+mine[k].value+'. '+mine[k].reason).join('\n')})
  }
  return ''
}
async function loopsToGraph(g,data){
  if(typeof data.paper!=='string'||data.args.some(a=>!Array.isArray(a.answers)||!Array.isArray(a.tasks)))throw Error('This review loop file is incomplete.')
  const {s,c:whole}=await wholePaper(g,'Reviewed paper',data.paper),asked=spine.levels.map(l=>l.question),ids={}
  for(const a of data.args)for(const t of a.tasks)if(t.type==='rung')asked[t.number-1]=t.q
  const bit=await bitFor(asked),told=x=>paragraphs([x.choice&&'Decision: '+x.choice,x.evidence&&'Evidence: '+x.evidence,x.reason])
  useBit(g,bit)
  const add=async(c,lane,level,x)=>addReading(g,{id:'R'+await stamp(whole.id,c.id,lane,level,x.answer,x.status),case:c.id,wording:0,level,bit:bit.digest,question:asked[level-1],lane,...x})
  const person=(c,where,level,x)=>add(c,'loops:'+whole.id+':'+where,level,{reader:'Reviewer not named',answer:told(x),status:x.choice||''})
  for(const a of data.args){
    const text=data.paper.slice(a.start,a.end),targets=(a.inspection?.targets||[]).map(t=>t.replace(/^Conclusion:\s*/i,''))
    const start=[...data.paper.slice(0,a.start)].length
    const c=addCase(g,{claim:targets.join(' ')||text.trim()||a.title,source:s.id,span:{quote:text,start,end:start+[...text].length},origin:'passage:'+s.sha256+':'+a.start+'-'+a.end})
    ids[a.id]=c.id
    if(a.inspection)await add(c,'formal:'+whole.id,6,{kind:'Method',reader:'Formal check',answer:paragraphs([a.inspection.reason,a.inspection.needs&&'Needed: '+(a.inspection.needs.filter(n=>n.needed).map(n=>n.premise).join(', ')||'no single premise')+'.']),status:''})
    // Every rung is answered in order. A passage reviewed as a whole is recorded at Derivation.
    const byLevel=new Map()
    a.tasks.forEach((t,i)=>{const x=a.answers[i],n=t.type==='rung'?t.number:t.type==='fork'?3:6;if(x)byLevel.set(n,[...(byLevel.get(n)||[]),x])})
    for(const [n,list] of [...byLevel].sort((p,q)=>p[0]-q[0]))await add(c,'loops:'+whole.id+':'+a.id,n,{reader:'Reviewer not named',answer:list.map(told).join('\n\n'),status:list.length===1?list[0].choice||'':''})
  }
  let open=0
  const j=data.joint,pairs=[]
  if(j?.inspection)await add(whole,'formal:'+whole.id,12,{kind:'Method',reader:'Formal check',answer:j.inspection.reason,status:''})
  for(const [i,t] of (j?.inspection?[]:j?.tasks||[]).entries()){
    const x=j.answers[i]
    if(!x)continue
    if(t.type==='rung')await person(whole,'joint',t.number,x)
    else{
      pairs.push(t.left+' × '+t.right+': '+x.choice+'. '+(x.reason||''))
      if(x.choice==='Conflict'){const id='L'+await stamp(whole.id,t.left,t.right);if(!activeLinks(g).some(l=>l.from===ids[t.left]&&l.to===ids[t.right]&&l.type==='Contradicts'))addLink(g,{id,from:ids[t.left],to:ids[t.right],type:'Contradicts',reviewer:'Reviewer not named',reason:x.reason||''})}
      if(x.choice==='Depends on')open++
    }
  }
  if(pairs.length)await add(whole,'pairs:'+whole.id,5,{reader:'Reviewer not named',answer:pairs.join('\n'),status:''})
  return open?open+' “Depends on” decisions do not say which way they run. Link those claims by hand.':''
}
async function recordToGraph(g,data){
  if(!Array.isArray(data.cases))throw Error('This record has no cases.')
  const text=typeof data.source?.text==='string'?data.source.text:'',ids={}
  const s=text?addSource(g,{title:words(data.source.title||data.run_id),text,sha256:await digestText(text)}):null
  for(const x of data.cases)ids[x.id]=addCase(g,{claim:words(x.claim||x.claim_label||x.label||x.id),source:s?.id||null,origin:'record:'+await stamp(data.run_id,s?.sha256,x.id)}).id
  for(const l of data.links||[]){
    const type=/depends/i.test(l.type)?'Depends on':/^supports?$/i.test(l.type)?'Supports':/contradict|conflict/i.test(l.type)?'Contradicts':words(l.type).replaceAll('_',' ')
    if(ids[l.from]&&ids[l.to]&&ids[l.from]!==ids[l.to]&&!activeLinks(g).some(k=>k.from===ids[l.from]&&k.to===ids[l.to]&&k.type===type))addLink(g,{id:'L'+await stamp(ids[l.from],ids[l.to],type),from:ids[l.from],to:ids[l.to],type,reviewer:'',reason:'Status in the record: '+(l.status||'unreviewed')})
  }
  return 'Claims and links were added. This kind of record holds no answers by level.'
}
async function reviewToGraph(g,data){
  const inner=JSON.parse(JSON.stringify(data?.review??data))
  for(const x of [inner,...Object.values(inner.shelf||{})])if(x.bit)x.bit=await addBit(x.bit)
  const d=readDraft(inner)
  d.questions??=questionsOf(d.bit)
  d.lane??='F'+await stamp(inner);d.case??='C'+await stamp('claim',inner)
  d.logged=await Promise.all(d.logged.map(async(x,i)=>x||(d.answers[i].trim()?'R'+await stamp(d.lane,d.bit.digest,i,d.answers[i]):'')))
  logDraft(g,d)
  return ''
}
const INTO=[
  [d=>d?.schema===GRAPH,async(g,d)=>{checkGraph(d);for(const b of d.bits)if((await addBit(b)).digest!==b.digest)throw Error('A question set in this file does not match its fingerprint.')
    for(const s of d.sources)if(await digestText(s.text)!==s.sha256)throw Error('The text of “'+s.title+'” does not match its fingerprint.')
    mergeGraph(g,d);return ''}],
  [d=>Array.isArray(d?.args)&&typeof d.paper==='string',loopsToGraph],
  [d=>d?.run&&typeof d.run==='object'&&Array.isArray(d.rows),dualToGraph],
  [d=>d?.schema==='orbits.record.v1',recordToGraph],
  [d=>Array.isArray((d?.review??d)?.answers),reviewToGraph],
]
// Work on a copy, so a file that fails part way adds nothing.
async function addToGraph(...files){
  const copy=JSON.parse(JSON.stringify(graph)),count=()=>LISTS.map(k=>copy[k].length).join(),was=copy.readings.length,first=count(),notes=[]
  for(const d of files){
    const match=INTO.find(([test])=>test(d))
    if(!match)throw Error('Choose a graph, SPINE review, Argument review, Independent review or orbits.record.v1 file.')
    notes.push(await match[1](copy,d))
  }
  checkGraph(copy)
  mergeGraph(graph,copy);saveGraph()
  return [count()===first?'Already in the graph. Nothing was added.':(copy.readings.length-was)+' readings added.',...notes].filter(Boolean).join(' ')
}
