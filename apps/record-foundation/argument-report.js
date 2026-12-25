(()=>{
const names=['Foundation','Axiom','Definition','Proposition','Dependency','Derivation','Evidence','Support','Challenge','Alternative','Interpretation','ORBITS check','Assessment'];
const prompts=['What ultimately grounds this account?','What is granted for this argument?','Which meaning applies here, and what distinguishes it?','What precisely is asserted, with what scope?','What must hold together? Which inputs can substitute?','What rule licenses the step?','What independent record can be inspected?','Which inference does the evidence support, and why?','Which premise, inference or conclusion is attacked?','What competing account explains the same facts?','What does this reading add beyond the source?','Are agent, time, domain, authority and meaning preserved?','What survives, what changed, and what remains open?'];
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const id=i=>String(i+1).padStart(2,'0')+' · '+names[i]
const css=`body{max-width:950px;margin:0 auto;background:#f8f5ea;color:#152c35;font:16px/1.5 system-ui;padding:4%}header{background:#112c36;color:#fff8de;padding:22px}small,b,a{color:#08675e}header small{color:#a9e1cf}h1,h2,h3{font-family:Georgia;font-weight:400;margin:8px 0}h1{font-size:34px}section{margin:12px 0;padding:14px 18px;border:1px solid #c6c8bf;background:#fffdf8;border-radius:7px;break-inside:avoid}p{white-space:pre-wrap;overflow-wrap:anywhere;margin:6px 0}small{overflow-wrap:anywhere}em{color:#914017;font-style:normal}mark{background:#f7d984}nav{line-height:2}summary{cursor:pointer}a{text-decoration:underline}h2{margin-top:24px} @media print{body{font-size:11pt;padding:0}header{background:white;color:black;padding:0}header small{color:#06584f}h2,h3{break-after:avoid}a{color:black}}`
function open(doc,state){
 const modal=document.createElement('dialog')
 modal.style.cssText='width:96vw;max-width:1200px;height:92vh;max-height:96vh;padding:0;overflow:auto'
 modal.innerHTML='<div class="dialog-head" style="flex-wrap:wrap;gap:6px"><select aria-label="Argument" class="input" style="width:195px"></select><button class="btn" id="newarg">New argument</button><button class="btn" id="editarg">Review fields</button><button class="btn" id="savehtml">Save HTML</button><button class="btn" id="printarg">Print / PDF</button><button class="btn" id="endarg">Close</button></div><div id="reviewedit" style="padding:12px" hidden></div><iframe title="Argument report" style="width:100%;height:77vh;border:0"></iframe>'
 document.body.append(modal)
 const $=s=>modal.querySelector(s),frame=$('iframe'),menu=$('select'),editor=$('#reviewedit')
 const args=new Map()
 for(const c of state.claimCards.filter(c=>c.documentId===doc.identity.id))args.set(c.identity.id,{title:c.title,seed:{3:c.smallestClaim,7:c.evidenceFor?.join('\n'),8:c.evidenceAgainst?.join('\n'),9:c.strongestRival,11:c.openChecks?.join('\n')}})
 for(const c of doc.record?.cases||[])args.set(c.id,{title:c.claim||c.id,seed:{3:c.claim}})
 if(!args.size)args.set('source',{title:doc.title,seed:{}})
 if(!Array.isArray(doc.argumentLog))doc.argumentLog=[]
 const log=doc.argumentLog.filter(r=>r?.hash===doc.identity.contentHash&&typeof r.arg==='string')
 for(const r of log)if(!args.has(r.arg))args.set(r.arg,{title:r.title,seed:{}})
 function menus(){menu.innerHTML=[...args].map(([k,a])=>'<option value="'+esc(k)+'">'+esc(a.title)+'</option>').join('')}
 menus()
 const tokens=wordMap.scan(doc).tokens
 const rev=(doc.wordReviews||[]).filter(r=>r&&r.hash===doc.identity.contentHash&&r.version===doc.identity.version&&r.doc===doc.identity.id&&tokens.some(t=>t.first===r.first&&t.last===r.last&&t.word===r.word))
 const refs=(r,i)=>Array.isArray(r.fields)?r.fields.includes(i):i===2
 const desc=r=>[r.reading,r.frame,r.relation].filter(Boolean).join(' · ')
 const records=i=>log.filter(r=>r.arg===menu.value&&r.index===i)
 const pending=(i,r)=>rev.some(v=>(refs(v,i)||i>=11)&&(!r||v.at>r.at))
 let html
 function render(){
 const a=args.get(menu.value)
 const links=names.map((n,i)=>'<a href="#f'+i+'">'+esc(id(i))+'</a>');const nav='<center>'+[links.slice(0,3),links.slice(3,5),links.slice(5,8),links.slice(8,11),links.slice(11)].map((group,i)=>group.join(i===3?' &nbsp; | &nbsp; ':' → ')).join('<br>↓<br>')+'</center>'
 const marked=[];let last=0
 for(const t of tokens)if(rev.some(r=>r.first===t.first)){marked.push(esc(doc.text.slice(last,t.start))+'<mark>'+esc(t.word)+'</mark>');last=t.end}
 marked.push(esc(doc.text.slice(last)))
 const seen=new Map()
 const history=rev.map((r,j)=>{
 const old=seen.get(r.first);seen.set(r.first,r)
 return '<section id="w'+j+'"><small>W'+(j+1)+' · L'+r.line+' / word '+r.w+' · chars '+r.first+'–'+r.last+' · '+esc(r.at)+'</small><h3>'+esc(r.word)+'</h3><p><b>Before</b> '+esc(old?desc(old):'Source wording only · no recorded interpretation')+'</p><p><b>Proposed</b> '+esc(desc(r))+'</p><p><b>Reason</b> '+esc(r.reason)+'</p><p><b>Review impact</b> '+esc(r.impact||'Not assessed')+'</p>'+names.map((n,i)=>refs(r,i)?'<a href="#f'+i+'">'+esc(n)+'</a> ':'').join('')+'</section>'
 }).join('')
 const rows=names.map((n,i)=>{
 const rs=records(i),r=rs.at(-1),seed=a.seed[i],touch=rev.map((x,j)=>refs(x,i)?'<a href="#w'+j+'">W'+(j+1)+'</a>':'').filter(Boolean)
 const status=pending(i,r)?'Recheck wording':r?.status||(seed?'From claim card · review needed':'Missing')
 return '<section id="f'+i+'"><h3>'+esc(id(i))+'</h3><em>'+esc(status)+'</em> '+(r?'<small>'+esc(r.at)+'</small>':'')+'<p>'+esc(prompts[i])+'</p><p>'+esc(r?.note||seed||'No finding recorded.')+'</p>'+(touch.length?'<p>Word history · '+touch.join(' ')+'</p>':'')+'<p><b>Check 1</b> '+esc(r?.one||'Pending')+'<br><b>Check 2</b> '+esc(r?.two||'Pending')+'</p>'+rs.slice(0,-1).map(x=>'<p><small>Earlier · '+esc([x.at,x.status,x.note,x.one,x.two].join(' · '))+'</small></p>').join('')+'</section>'
 }).join('')
 html='<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>'+esc(a.title)+'</title><style>'+css+'</style><body><header><small>ORBITS / ARGUMENT REVIEW · '+esc(menu.value)+'</small><h1>'+esc(a.title)+'</h1><p>'+esc(doc.title)+' · '+esc(doc.identity.id)+' · v'+esc(doc.identity.version)+' · '+(doc.locked?'locked':'unlocked')+'</p><small>SHA-256 '+esc(doc.identity.contentHash)+'</small></header><p>'+tokens.length+' words · '+seen.size+' reviewed occurrences · '+rev.length+' proposed readings · '+names.filter((_,i)=>records(i).length).length+' of 13 fields with manual entries.</p><h2>Argument structure</h2><p>Review order only. Challenge, alternative and interpretation examine the same argument in parallel. Checks are reviewer notes and require independent verification.</p><nav>'+nav+'</nav><p><a href="#source">Original source</a> · <a href="#history">Word history</a> · <a href="#f12">Current assessment</a></p><h2 id="source">Original source</h2><p>'+marked.join('')+'</p><h2 id="history">Word history</h2><p>Reviews apply to the source. Field flags request review across its arguments. The original wording stays intact.</p>'+(history||'<p>No readings recorded. Select a word in Read to propose a meaning.</p>')+'<h2>Field reviews</h2>'+rows+'</body></html>'
 frame.srcdoc=html
 }
 function edit(){
 const ix=Number($('#field').value),r=records(ix).at(-1)
 $('#note').value=r?.note||args.get(menu.value).seed[ix]||''
 $('#one').value=r?.one||'';$('#two').value=r?.two||'';$('#status').value=r?.status||'Open'
 $('#question').textContent=prompts[ix]
 }
 editor.innerHTML='<form><select id="field" class="input">'+names.map((n,i)=>'<option value="'+i+'">'+id(i)+'</option>').join('')+'</select><p id="question"></p><textarea class="input" required id="note" placeholder="Finding and source"></textarea><input class="input" id="one" placeholder="Check 1 · method, result and receipt"><input class="input" id="two" placeholder="Check 2 · independent method, result and receipt"><select id="status" class="input"><option>Open</option><option>Supported</option><option>Challenged</option><option>Not applicable</option></select><button class="btn">Save field revision</button> <small>Session only. Export JSON to keep edits.</small></form>'
 $('#field').onchange=edit
 $('form').onsubmit=e=>{
 e.preventDefault();if(!doc.locked)return alert('Source lock required.')
 const entry={arg:menu.value,title:args.get(menu.value).title,index:+$('#field').value,at:new Date().toISOString(),hash:doc.identity.contentHash,note:$('#note').value.trim(),one:$('#one').value.trim(),two:$('#two').value.trim(),status:$('#status').value}
 if(!entry.note)return
 doc.argumentLog.push(entry);log.push(entry);frame.onload=()=>{frame.contentDocument.getElementById('f'+entry.index)?.scrollIntoView();frame.onload=null};render()
 }
 $('#editarg').onclick=()=>{editor.hidden=!editor.hidden;edit()}
 $('#newarg').onclick=()=>{const title=prompt('Argument title')?.trim();if(!title)return;const k=crypto.randomUUID();args.set(k,{title,seed:{}});const item={arg:k,title,hash:doc.identity.contentHash,index:-1};doc.argumentLog.push(item);log.push(item);menus();menu.value=k;render();edit()}
 menu.onchange=()=>{render();edit()}
 $('#savehtml').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));a.download=doc.identity.id+'-argument.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
 $('#printarg').onclick=()=>frame.contentWindow.print()
 $('#endarg').onclick=()=>modal.close();modal.onclose=()=>modal.remove()
 modal.showModal();render()
}
window.argumentReport={names,open}
})();
