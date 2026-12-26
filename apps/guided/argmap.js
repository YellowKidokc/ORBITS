// Draws the argument records: one map of how the arguments join, then a diagram of each one.
// Everything comes from the records. A gap is drawn as a gap.
const ROLE_NAMES={foundation:'Foundation',axiom:'Axiom',definition:'Definition',premise:'Premise',evidence:'Evidence',unclear:'Role unclear'}
const sameText=t=>String(t).toLowerCase().replace(/^\([^)]*\)\s*/,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const clip=(t,n)=>{t=String(t).replace(/\s+/g,' ').trim();return t.length>n?t.slice(0,n).replace(/\s+\S*$/,'')+'…':t}
// Each saved link is one line of text. Read the forms our own files write; keep any other line as it stands.
function readLink(line,ids){
  let m=line.match(/^(\S+) \((\w+)\): ([\s\S]+)$/)
  if(m&&ROLE_NAMES[m[2]])return {id:m[1],roles:[m[2]],text:m[3]}
  if(ids.has(line))return {id:line,roles:['premise'],text:'',argument:line}
  m=line.match(/^(\S+) × (\S+) /)
  if(m&&ids.has(m[1])&&ids.has(m[2]))return {pair:[m[1],m[2]]}
  m=line.match(/^(.+?) \(([^,()]+), ([^()]+)\)$/)
  if(m&&ids.has(m[1]))return {id:m[1],roles:['premise'],text:'',argument:m[1]}
  m=line.match(/^(.*?)(\S+) “([\s\S]+)”/)
  if(m&&/axiom/i.test(m[1]))return {id:m[2],roles:['axiom'],text:m[3]}
  return {id:'',roles:['premise'],text:line}
}
function readArguments(list){
  const ids=new Set(list.map(a=>a.argument_id)),claims=new Map(),pairs=[]
  for(const a of list){const k=sameText(a.claim);if(k)claims.set(k,[...(claims.get(k)||[]),a.argument_id])}
  const items=list.map(a=>{
    const grounds=[]
    for(const line of a.depends_on){
      const g=readLink(line,ids)
      if(g.pair){if(!pairs.some(p=>p.join()===g.pair.join()))pairs.push(g.pair);continue}
      const seen=g.id&&grounds.find(x=>x.id===g.id)
      if(seen){for(const r of g.roles)if(!seen.roles.includes(r))seen.roles.push(r);continue}
      if(g.argument)g.text=list.find(x=>x.argument_id===g.argument).claim
      g.from=g.argument?[g.argument]:(claims.get(sameText(g.text))||[])
      grounds.push(g)
    }
    // Data already shown as a ground is not repeated.
    const extra=a.toulmin.data.split('\n').filter(t=>t.trim()&&!grounds.some(g=>sameText(g.text)===sameText(t)))
    const targets=a.aspic.target.split(/,\s*/).filter(Boolean)
    return {a,grounds,extra:[...new Set(extra)],targets}
  })
  return {items,pairs}
}
const jump=id=>`<button class="map-jump" data-map-go="${esc(id)}">${esc(id)}</button>`
function drawOne({a,grounds,extra,targets}){
  const t=a.toulmin,s=a.aspic,hit=g=>g.id&&targets.includes(g.id)
  const ground=g=>{
    const own=g.from.includes(a.argument_id),from=g.from.filter(id=>id!==a.argument_id)
    return `<li class="ground ${g.roles.includes('axiom')?'axiom':esc(g.roles[0])}${hit(g)?' hit':''}"><b>${esc(g.roles.map(r=>ROLE_NAMES[r]).join(' + '))}${g.id?' · '+esc(g.id):''}${hit(g)?' · <i>under attack</i>':''}</b><span>${esc(g.text)}</span>${from.length?`<small>Argued in ${from.map(jump).join(' ')}</small>`:''}${own?'<small class="warn">This is also its own conclusion: a circle.</small>':''}</li>`
  }
  const rows=grounds.map(ground).join('')+extra.map(x=>`<li class="ground evidence"><b>Data</b><span>${esc(x)}</span></li>`).join('')
  const attack=s.objection.trim()||s.target.trim()
  return `<figure class="arg-figure" aria-label="Diagram of ${esc(a.argument_id)}">
    <ul class="grounds">${rows||'<li class="ground gap"><b>Rests on</b><span>Nothing recorded</span></li>'}</ul>
    <div class="because${t.warrant.trim()?'':' gap'}"><b>Because</b>${prose(t.warrant,'No warrant recorded. The step is open.')}${t.backing.trim()?`<div class="backing"><b>Backing</b>${prose(t.backing)}</div>`:''}</div>
    <div class="therefore"><b>Therefore</b><span>${esc(a.claim)}</span>${t.qualifier.trim()?`<small>Holds as: ${esc(t.qualifier)}</small>`:''}${t.exception.trim()?`<small>Unless: ${esc(t.exception)}</small>`:''}</div>
    ${attack?`<div class="attack"><b>Challenge${targets.length?' → '+esc(targets.join(', ')):''}${s.attack_type.trim()?' · '+esc(s.attack_type):''}</b>${prose(s.objection,'No wording recorded')}</div>
    <div class="reply${s.reply.trim()?'':' gap'}"><b>Reply</b>${prose(s.reply,'No reply recorded')}</div>`:''}
    <figcaption>${a.span_ids.length?'Source spans: '+a.span_ids.map(esc).join(', '):'No source span linked'}</figcaption></figure>`
}
// One box per argument. Arrows run from what is argued first to what is built on it.
function drawTogether(items,pairs,title){
  const W=1000,BW=226,BH=104,GX=24,GY=62,per=4,here=new Map(items.map(x=>[x.a.argument_id,x]))
  const nodes=items.map(x=>({key:x.a.argument_id,top:x.a.argument_id,text:x.a.claim,note:x.a.toulmin.qualifier||'',kind:'arg',hit:x.targets.length>0||!!x.a.aspic.objection.trim()}))
  const edges=[],uses=new Map()
  for(const x of items)for(const g of x.grounds){
    const from=g.from.filter(id=>id!==x.a.argument_id&&here.has(id))
    if(from.length)for(const f of from){if(!edges.some(e=>e.from===f&&e.to===x.a.argument_id))edges.push({from:f,to:x.a.argument_id})}
    else if(!g.from.length&&g.text){const k=sameText(g.text);(uses.get(k)||uses.set(k,{g,by:new Set(),axiom:false}).get(k)).by.add(x.a.argument_id);if(g.roles.includes('axiom'))uses.get(k).axiom=true}
  }
  let shared=0
  for(const [k,u] of uses)if(u.by.size>1){
    shared++;nodes.push({key:'~'+k,top:(u.axiom?'Shared axiom':'Shared ground')+(u.g.id?' · '+u.g.id:''),text:u.g.text,note:'',kind:u.axiom?'axiom':'ground'})
    for(const to of u.by)edges.push({from:'~'+k,to})
  }
  const rank=new Map(),busy=new Set()
  const level=k=>{
    if(rank.has(k))return rank.get(k)
    if(busy.has(k))return 0
    busy.add(k);const up=edges.filter(e=>e.to===k&&!busy.has(e.from)).map(e=>level(e.from)+1);busy.delete(k)
    const n=Math.max(0,...up);rank.set(k,n);return n
  }
  nodes.forEach(n=>level(n.key))
  const reach=(k,a,b,seen=new Set())=>{for(const e of edges)if(e[a]===k&&!seen.has(e[b])){seen.add(e[b]);reach(e[b],a,b,seen)}return seen}
  const loop=new Set(nodes.filter(n=>reach(n.key,'from','to').has(n.key)).map(n=>n.key))
  let y=8;const at=new Map()
  for(let r=0;r<=Math.max(...rank.values());r++){
    const row=nodes.filter(n=>rank.get(n.key)===r)
    // Boxes sit near what they are built on, so fewer arrows cross.
    const near=n=>{const p=edges.filter(e=>e.to===n.key&&at.has(e.from)).map(e=>at.get(e.from).x);return p.length?p.reduce((a,b)=>a+b,0)/p.length:Infinity}
    const order=new Map(row.map((n,i)=>[n,[near(n),i]]));row.sort((a,b)=>(order.get(a)[0]-order.get(b)[0]||0)||order.get(a)[1]-order.get(b)[1])
    for(let i=0;i<row.length;i+=per){
      const line=row.slice(i,i+per),x0=(W-line.length*BW-(line.length-1)*GX)/2
      line.forEach((n,j)=>at.set(n.key,{x:x0+j*(BW+GX),y}))
      y+=BH+(i+per<row.length?18:GY)
    }
  }
  const H=y-GY+12
  const line=(a,b,cls,data='')=>{const p=at.get(a),q=at.get(b),down=q.y>p.y,x1=p.x+BW/2,x2=q.x+BW/2,y1=down?p.y+BH:p.y,y2=down?q.y-3:q.y+BH+3,m=(y1+y2)/2
    // An arrow that skips a row bends around the boxes between, so it is never hidden behind one.
    const top=Math.min(y1,y2),low=Math.max(y1,y2),lo=Math.min(x1,x2)-8,hi=Math.max(x1,x2)+8
    const block=[...at.values()].filter(v=>v!==p&&v!==q&&v.y>=top&&v.y+BH<=low&&v.x<hi&&v.x+BW>lo)
    if(block.length){
      const right=Math.max(...block.map(v=>v.x+BW))+14,left=Math.min(...block.map(v=>v.x))-14,x=right<W-4&&(Math.abs(right-(x1+x2)/2)<=Math.abs(left-(x1+x2)/2)||left<4)?right:Math.max(4,left)
      const a=Math.min(...block.map(v=>v.y)),b=Math.max(...block.map(v=>v.y+BH)),[f,g]=down?[a,b]:[b,a]
      return `<path class="${cls}" ${data} d="M${x1} ${y1} C${x1} ${(y1+f)/2} ${x} ${(y1+f)/2} ${x} ${f} L${x} ${g} C${x} ${(g+y2)/2} ${x2} ${(g+y2)/2} ${x2} ${y2}"/>`
    }
    return `<path class="${cls}" ${data} d="M${x1} ${y1} C${x1} ${m} ${x2} ${m} ${x2} ${y2}"/>`}
  const id='tip-'+title.replace(/\W/g,'')
  return `<section class="arg-map"><h3>${esc(title)}</h3><p class="map-key">Arrows run from what is argued first to what is built on it. ${edges.length?'':'<strong>No links between these are recorded, so none are drawn.</strong> '}<span class="on-screen">Click a box to trace it.</span></p>
  <div class="map-scroll"><svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(title)}"><defs><marker id="${id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 8 4 0 8z"/></marker></defs>
  ${edges.map(e=>line(e.from,e.to,'map-edge'+(loop.has(e.from)&&loop.has(e.to)?' loop':''),`marker-end="url(#${id})" data-from="${esc(e.from)}" data-to="${esc(e.to)}"`)).join('')}
  ${pairs.filter(p=>p.every(k=>at.has(k))).map(p=>line(p[0],p[1],'map-edge undirected')).join('')}
  ${nodes.map(n=>{const p=at.get(n.key);return `<foreignObject x="${p.x}" y="${p.y}" width="${BW}" height="${BH}"><button xmlns="http://www.w3.org/1999/xhtml" class="map-box ${n.kind}${n.hit?' hit':''}${loop.has(n.key)?' loop':''}" data-map-node="${esc(n.key)}" title="${esc(n.text)}">${n.kind==='axiom'||n.kind==='ground'?'':bigId(n.top)}<b class="map-top">${bigId(n.top)&&n.kind!=='axiom'&&n.kind!=='ground'?'':esc(n.top)}${n.hit?' <i>challenged</i>':''}</b><span>${esc(clip(n.text,bigId(n.top)?64:82))}</span>${n.note?`<small>${esc(clip(n.note,28))}</small>`:''}</button></foreignObject>`}).join('')}</svg></div>
  <p class="map-says" aria-live="polite"></p>
  ${loop.size?'<p class="map-key"><strong>Red arrows run in a circle:</strong> these arguments rest on each other.</p>':''}${pairs.length?'<p class="map-key">A dashed line means two arguments are linked, but the direction is only in the reviewer’s decision.</p>':''}</section>`
}
function drawArguments(){
  const list=companion().arguments
  if(!list.length||window.BLANK)return
  const {items,pairs}=readArguments(list),box=$('#argument-list')
  // The original record stays under its diagram.
  items.forEach((x,i)=>{
    const card=box.children[i],record=document.createElement('details')
    record.className='arg-record';record.innerHTML='<summary>Full record</summary>'
    record.append(...[...card.children].slice(1));card.insertAdjacentHTML('beforeend',drawOne(x));card.append(record)
  })
  const main=items.filter(x=>!/^CLAIM /.test(x.a.argument_id)),rest=items.filter(x=>/^CLAIM /.test(x.a.argument_id))
  box.insertAdjacentHTML('afterbegin',(main.length?drawTogether(main,pairs,'How the arguments join'):'')+(rest.length?drawTogether(rest,[],'Claims found section by section'):''))
}
document.addEventListener('click',event=>{
  const go=event.target.closest('[data-map-go]');if(go){document.getElementById(go.dataset.mapGo)?.scrollIntoView({block:'start'});return}
  const node=event.target.closest('[data-map-node]');if(!node)return
  const map=node.closest('.arg-map'),key=node.dataset.mapNode,edges=[...map.querySelectorAll('[data-from]')],off=node.classList.contains('picked')
  const walk=(a,b)=>{const seen=new Set([key]);for(let grew=true;grew;){grew=false;for(const e of edges)if(seen.has(e.dataset[a])&&!seen.has(e.dataset[b])){seen.add(e.dataset[b]);grew=true}}return seen}
  const up=walk('to','from'),down=walk('from','to'),boxes=[...map.querySelectorAll('[data-map-node]')],says=map.querySelector('.map-says')
  boxes.forEach(b=>{b.classList.toggle('picked',!off&&b===node);b.classList.toggle('faded',!off&&!up.has(b.dataset.mapNode)&&!down.has(b.dataset.mapNode))})
  edges.forEach(e=>e.classList.toggle('faded',!off&&!(up.has(e.dataset.from)&&up.has(e.dataset.to))&&!(down.has(e.dataset.from)&&down.has(e.dataset.to))))
  if(off){says.textContent='';return}
  const names=set=>boxes.filter(b=>b!==node&&set.has(b.dataset.mapNode)).map(b=>b.dataset.mapNode.startsWith('~')?'“'+clip(b.title,60).replace(/\.$/,'')+'”':b.dataset.mapNode).join(', ')
  says.innerHTML=(names(up)?'Rests on '+esc(names(up))+'. ':'Rests on nothing else in this map. ')+(names(down)?'Take it out and '+esc(names(down))+' must be read again. That does not mean refuted. ':'Nothing else here is built on it. ')+(key.startsWith('~')?'':'Open '+jump(key))
})
