const hostedStarter=config.edition==='Starter';
const validTerms=rows=>Array.isArray(rows)&&rows.length>0&&rows.every(r=>Array.isArray(r)&&r.length===5&&r.every(x=>typeof x==='string')&&r[0].trim());
if(hostedStarter)try{
 const localTerms=JSON.parse(sessionStorage.getItem('localTerms2'));
 if(localTerms?.release===config.lexDigest&&validTerms(localTerms.terms)){config.terms=localTerms.terms;config.edition='Full'}
}catch{}
const api=machine(config),$=id=>document.getElementById(id),app=$('app'),key='orbits-loops-v2-'+config.edition;
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const demo='Both fathers stood before the fall.\nOnly Russ identified the source.';
let s=null,id='A1',draft={paper:'',args:[]},memory=[],local=location.protocol==='http:'&&location.hostname==='127.0.0.1';
$('edition').textContent=config.edition+' · '+new Set(config.terms.filter(x=>x[4]==="literal").map(x=>x[0].toLowerCase())).size+' terms';
dictionary();
function warn(x=''){$('alert').textContent=x;if(x)closeDrawers()}
function remember(){
 try{localStorage.setItem(key,JSON.stringify({s,id,draft,memory}));$('saveState').textContent='Saved in this browser · '+new Date().toLocaleTimeString()}
 catch{$('saveState').textContent='Browser storage unavailable. Export JSON before closing.'}
}
function download(value,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));a.download=name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
const exportReview=()=>s?download({...s,lexiconRelease:config.lexDigest,lessons:memory},'ORBITS-review-'+Date.now()):warn('Start a review before exporting.');
$('fresh').onclick=()=>{if(!confirm('Replace this review? Export first to keep it. Correction reminders are retained on this device.'))return;s=null;draft={paper:'',args:[]};id='A1';remember();render()};
$('open').onchange=async e=>{
 try{if(!e.target.files.length)return;const obj=JSON.parse(await e.target.files[0].text()),next=api.replay(obj);
 if(s&&!confirm('Replace this active review?'))return;
 s=next;
 for(const e of s.events.filter(e=>e.action==='reopen')){
   const target=api.lane(s,e.lane).tasks[e.data.index];
   if(!memory.some(m=>m.date===e.at))memory.push({key:label(target).toLowerCase(),reason:e.data.reason,date:e.at});
 }
 id=s.args.find(a=>!api.done(a))?.id||'J';draft={paper:'',args:[]};remember();render()}
 catch(err){warn('Could not open review. '+err.message)}
 finally{e.target.value=''}
};
function startScreen(){
 app.innerHTML=`
 <div class="hero"><div class="overview">
 <div class="kicker">ORBITS &nbsp; / &nbsp; Paper analysis</div>
 <h1>Argument review</h1>
 <p class="deck">Trace each claim to its evidence. Check arguments separately, then see how they hold up together.</p>
 <div class="row samples"><span>Try a sample</span><button id="example" data-icon="clock">Time order</button><button id="sample" data-icon="book">Two fathers</button></div>
 </div><div class="system"><div id="orbit" aria-label="Explore the six lenses"></div></div></div>
 <div class="startgrid">
 <section class="paperPanel"><div class="row title"><span class="num">01</span><h2>Source paper</h2><label class="load" data-icon="upload">Import text<input id="textfile" type="file" hidden accept=".txt,.md"></label></div>
 <label class="sr" for="paper">Original paper</label>
 <textarea id="paper" placeholder="Paste your paper or argument here…"></textarea>
 <div class="row tools"><button id="add" data-icon="mark">Mark selection</button><button id="split" data-icon="split">Split by line</button><button id="clear" data-icon="clear">Clear marks</button><span id="words"></span></div>
 <div id="list"></div></section>
 <section class="setup"><div class="row title"><span class="num">02</span><h2>Review setup</h2></div>
 <label for="modeSelect">Review mode</label><select id="modeSelect"><option value="run">Run to a gap</option><option value="guided">Detailed review</option></select>
 <p id="modeHint"></p>
 <div class="counter"><span>Arguments</span><b id="marked"></b></div>
 <button class="primary" id="begin">Start review ${svg('arrow')}</button>
 <small id="markHint"></small></section></div>`;
 decorate(app);orbit();
 const mode=$('modeSelect');
 mode.value=draft.mode||'run';
 function describe(){draft.mode=mode.value;$('modeHint').textContent=mode.value==='run'?'Check supported logical forms and timestamps. Pause when a conclusion needs your judgment.':'Examine each marked word in context, then review wording and evidence across all 13 rungs.';remember()}
 mode.onchange=describe;describe();
 const p=$('paper');p.value=draft.paper;
 function marks(){
 const n=p.value.trim()?p.value.trim().split(/\s+/).length:0;
 $('words').textContent=n+' word'+(n===1?'':'s');
 $('marked').textContent=String(draft.args.length||(n?1:0)).padStart(2,'0');
 $('clear').disabled=!draft.args.length;
 $('markHint').textContent=draft.args.length?'Editing the paper clears the marked passages.':'Without marks, the full paper runs as one argument.';
  $('list').innerHTML=draft.args.map((a,i)=>'<label>A'+(i+1)+' · '+a.start+'–'+a.end+'<input value="'+esc(a.title)+'"></label><p>'+esc(p.value.slice(a.start,a.end).slice(0,200))+'</p>').join('');
 $('list').querySelectorAll('input').forEach((x,i)=>x.oninput=()=>{draft.args[i].title=x.value;remember()});remember()}
 p.oninput=()=>{draft={paper:p.value,args:[],mode:mode.value};marks()};
 $('textfile').onchange=async e=>{if(e.target.files.length){p.value=await e.target.files[0].text();p.oninput()}};
 function add(start,end){if(p.value.slice(start,end).trim())draft.args.push({start,end,title:'Argument '+(draft.args.length+1)})}
 $('add').onclick=()=>{if(p.selectionStart===p.selectionEnd)return warn('Highlight the passage to mark first.');add(p.selectionStart,p.selectionEnd);marks()};
 $('clear').onclick=()=>{draft.args=[];marks()};
 $('split').onclick=()=>{draft.args=[];for(const m of p.value.matchAll(/[^\n]+/g))add(m.index,m.index+m[0].length);marks()};
 $('sample').onclick=()=>{if(p.value&&!confirm('Replace draft with the example?'))return;p.value=demo;p.oninput();$('split').click()};
 $('example').onclick=()=>{if(p.value&&!confirm('Replace draft?'))return;p.value='Same day. Aaron at 12:14. June at 12:15. Conclusion: Aaron before June.\nSame day. Russ at 12:14. June at 12:15. Conclusion: Russ before June.';p.oninput();$('split').click()};
 $('begin').onclick=()=>{try{if(!draft.args.length)add(0,p.value.length);s=api.start(p.value,draft.args,$('modeSelect').value);draft={paper:'',args:[]};id=s.args.find(x=>!api.done(x))?.id||'J';remember();render()}catch(err){warn(err.message)}};marks()
}
function select(k,caption,choices,selected){return '<label>'+caption+'<select id="'+k+'"><option value="">Choose…</option>'+choices.map(v=>'<option '+(v===selected?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>'}
function label(t){return t.type==='gap'?'Conclusion check':t.type==='fork'?'“'+t.word+'”':t.type==='pair'?t.left+' × '+t.right:t.number+' · '+t.name}
function history(a,edit=false){
 return a.answers.map((x,i)=>'<details><summary>'+esc(label(a.tasks[i]))+' · '+esc(x.choice)+'</summary>'+finding(x)+(edit?'<button data-reopen="'+i+'">Correct from here</button>':'')+'</details>').join('')
}
function render(){
 closeDrawers();warn();$('save').onclick=exportReview;$('save').disabled=!s;if(!s)return startScreen();
 const a=api.lane(s,id),t=api.current(s,id),ready=s.args.every(api.done);
 const run=s.version===3;
 const nav=[...s.args,s.joint].map(x=>'<button class="'+(a===x?'active':'')+'" data-id="'+x.id+'" '+(x===s.joint&&!ready?'disabled':'')+'>'+x.id+' · '+esc(x.title)+'<span>'+(x===s.joint&&!ready?'Locked':api.done(x)?(run?(x.answers.length?'Reviewed':x.id==='J'&&s.args.length===1?'No pair needed':'Rule checked'):'Checked'):x.answers.length+' / '+x.tasks.length+' · Paused')+'</span></button>').join('');
 app.innerHTML='<div class="runhead"><div class="kicker">Review workbench &nbsp; / &nbsp; '+(run?'Run to a gap':'Detailed review')+'</div><h1>'+esc(a.title)+'</h1></div><div class="grid"><aside><b>Review queue</b><div class="queue">'+nav+'</div><small>Complete each argument before comparing pairs and checking all 13 rungs together.</small></aside><div><section id="work"></section>'+report()+'<section id="research"><h2>Research this question</h2><input id="q" placeholder="Search the original paper" aria-label="Research query"><div class="row"><button id="search">Find in paper</button>'+(local?'<button id="corpus">Search argument API</button>':'')+'</div><div id="library"></div><small>Record relevant evidence in your reason. Search never settles a question.</small></section><section><h2>Decision trail</h2>'+history(a,true)+'<details><summary>All events · '+s.events.length+'</summary>'+eventRows(s.events)+'</details><details><summary>Original paper</summary><pre>'+esc(s.paper)+'</pre></details></section></div></div>';
 if(run){
   app.querySelector('aside small').textContent='Word matches appear in the notes. Review only unresolved conclusions.';
   $('rows').parentNode.remove();
   $('work').insertAdjacentHTML('afterend',runNotes(a,s));
 }
 app.querySelectorAll('[data-id]').forEach(el=>el.onclick=()=>{id=el.dataset.id;remember();render()});
 app.querySelectorAll('[data-reopen]').forEach(el=>el.onclick=()=>{
  const index=Number(el.dataset.reopen),reason=prompt('What was missed? This reopens the selected and following checks here and resets combined decisions. The old record remains in the audit trail.');
  if(!reason?.trim())return;
  api.record(s,id,'reopen',{index,reason});
  const target=a.tasks[index];
  memory.push({key:label(target).toLowerCase(),reason,date:s.events.at(-1).at});remember();render()
 });
 $('search').onclick=()=>{
 const q=$('q').value.trim().toLowerCase();if(!q)return;
 $('library').innerHTML=s.paper.split('\n').map((v,i)=>v.toLowerCase().includes(q)?'<p>Line '+(i+1)+' · '+esc(v)+'</p>':'').join('')||'No literal match. Keep the question open.'};
 if(local)$('library').insertAdjacentHTML('afterend','<p><small>Local API · Peldszus &amp; Stede, 2015 · English microtexts · CC BY-NC-SA 4.0 · <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer">License</a></small></p>');
 if(local)$('corpus').onclick=async()=>{
 const q=$('q').value.trim();if(!q)return;
 try{const res=await fetch('/arguments?q='+encodeURIComponent(q));if(!res.ok)throw Error();
 const results=await res.json();$('library').innerHTML=results.map(x=>'<p>'+esc(x.id)+' · '+esc(x.stance)+'<br>'+esc(Object.values(x.units).join(' '))+'<br>'+esc(x.source)+'</p>').join('')||'No match in 112 texts. Search the paper or cite another source.'}
 catch{$('library').textContent='API unavailable. Review paused. Use Find in paper.'}};
 if(run&&!t){
  const summary=id==='J'&&s.args.length===1?s.args[0]:a;
  const next=s.args.find(x=>!api.done(x))?.id||'J';
  $('work').innerHTML='<h2>'+(!ready?'Other arguments need review':api.done(s.joint)?'Run finished':'Combined review pending')+'</h2><p>'+esc(summary.answers[0]?.choice||summary.inspection.reason)+'</p><p>Results concern the stated inputs. Unchecked rungs remain unassessed.</p><button class="primary" id="next">'+(id==='J'?'Export run':'Show '+next)+'</button>';
  $('next').onclick=()=>{if(id==='J')return exportReview();id=next;remember();render()};return
 }
 if(!t){$('work').innerHTML='<h2>'+(id==='J'?'Combined review recorded':'Local checks recorded')+'</h2><p>Completion records your findings, including any broken or conditional claims.</p><button id="next">'+(id==='J'?'Export review':'Go to next review')+'</button>';
 $('next').onclick=()=>{if(id==='J')return $('save').click();id=s.args.find(x=>!api.done(x))?.id||'J';remember();render()};return}
 const prev=s.events.filter(e=>e.lane===id).at(-1);
 const v=prev?.action==='hold'&&prev.index===a.answers.length?prev.data:{};
 const fork=t.type==='fork',pair=t.type==='pair',joint=id==='J';
 let content='<span class="badge">'+(v.reason?'ON HOLD':'PAUSED')+' · '+id+' / '+(a.answers.length+1)+' OF '+a.tasks.length+'</span>';
 if(run){
   content+='<h1>Conclusion needs review</h1><p>'+esc(t.question)+'</p><blockquote>'+esc(t.quote)+'</blockquote>';
   for(const x of joint?s.args:[a])content+='<details open><summary>'+x.id+' · '+esc(x.title)+'</summary><pre>'+esc(s.paper.slice(x.start,x.end))+'</pre>'+history(x)+'</details>';
   if(a.inspection.counter)content+='<p>Counterexample · '+esc(Object.entries(a.inspection.counter).map(([k,v])=>k+' = '+v).join(' · '))+'</p>';
   content+=select('choice','Reviewer decision',['Supported within scope','Rejected','No conclusion required'],v.choice)+'<label>Source or justification<textarea id="evidence">'+esc(v.evidence)+'</textarea></label><small>Leave unresolved if the evidence is missing. No decision is inferred from the text.</small>';
 }else if(fork){
 const i=t.start-t.offset,j=t.end-t.offset;
 content+='<h1>What does this change?</h1><blockquote>'+esc(t.sentence.slice(0,i))+'<mark>'+esc(t.word)+'</mark>'+esc(t.sentence.slice(j))+'</blockquote><small>Source characters '+(a.start+t.start)+'–'+(a.start+t.end)+' · end excluded</small>';
 content+=t.hits.map(h=>'<p><b>'+esc(h.word)+'</b> · '+esc(h.roles.join(' / '))+'</p>').join('');
 const suggestions={'only':'Does exclusivity apply to the person, the action or the object?', 'before':'Does this constrain order alone, or does the author also assert a cause?', 'since':'Is this a starting time, a reason, or ambiguous?', 'must':'Is the claim a requirement or a conclusion drawn from evidence?', 'may':'Does it express permission or possibility?', 'both':'Which two referents are in scope? Is a common property also asserted?', 'only if':'Which condition is necessary? Is sufficiency asserted separately?', 'is':'Is this identity, class membership or a description?'};
 if(suggestions[t.word.toLowerCase()])content+='<p>'+esc(suggestions[t.word.toLowerCase()])+'</p>';
 content+='<small>Enter the competing readings only if supportable. For a false alarm, explain why it is irrelevant. Otherwise save an open question.</small>';
 const options=['Strengthens','Weakens','Neutral','Changes claim','Unclear'];
 content+='<div class="two">'+['A','B'].map(k=>'<div><label>Reading '+k+'<textarea id="'+k.toLowerCase()+'" placeholder="Describe this interpretation">'+esc(v[k.toLowerCase()])+'</textarea></label>'+select('effect'+k,'Effect on this argument',options,v['effect'+k])+'</div>').join('')+'</div>'+select('choice','Which reading does the text support?',['A','B','Equivalent','Irrelevant'],v.choice);
 }else{
 content+='<h1>'+esc(label(t))+'</h1>';
 const args=pair?s.args.filter(x=>[t.left,t.right].includes(x.id)):joint?s.args:[a];
 for(const x of args)content+='<details '+(pair||!joint?'open':'')+'><summary>'+x.id+' · '+esc(x.title)+'</summary><pre>'+esc(s.paper.slice(x.start,x.end))+'</pre>'+(joint?history(x):'')+'</details>';
 if(joint&&!pair)content+='<details><summary>Pair findings</summary>'+history({...a,answers:a.answers.slice(0,a.tasks.filter(x=>x.type==='pair').length)})+'</details>';
 content+='<p>'+esc(pair?'Compare the claims, definitions and evidence. Identify direction, dependency or conflict in your reason.':(joint?'Across all arguments together — ':'')+t.q)+'</p>'+select('choice','Your finding',pair?['Compatible','Depends on','Conflict','Independent','Shared premise']:['Supported','Conditional','Broken','Outside scope'],v.choice)
 }
 if(!run&&!fork&&!pair)content+=wording(t,v);
 const reminders=memory.filter(m=>m.key===label(t).toLowerCase());
 $('work').innerHTML=content+reminders.map(m=>'<p class="warning">Previous correction · '+esc(m.reason)+'</p>').join('')+'<label>Reason, evidence or open question<textarea id="reason">'+esc(v.reason)+'</textarea></label><div class="row"><button id="hold">Save &amp; stay here</button><button id="record" class="primary">Record decision &amp; advance one</button></div>';
 const getForce=(!run&&!fork&&!pair)?attachGrade(v):()=>({});
 if(run)$('record').textContent='Record decision and continue';
 function readForm(){return {...getForce(),...Object.fromEntries((run?['choice','reason','evidence']:fork?['a','b','effectA','effectB','choice','reason']:['choice','reason']).map(k=>[k,$(k).value]))}}
 let changed=false;
 $('work').oninput=()=>{changed=true;$('saveState').textContent='Unsaved draft. Save a hold or record your decision.'};
 for(const el of [...app.querySelectorAll('[data-id]'),$('save')]){
   const old=el.onclick;
   el.onclick=()=>{
    if(changed){
      const draft=readForm();
      if(!draft.reason.trim())return warn('Add a reason or open question to save this draft before leaving.');
      api.record(s,id,'hold',draft);changed=false;remember();
    }
    old();
   }
 }
 for(const action of ['hold','record'])$(action).onclick=()=>{
 const data=readForm();
 try{api.record(s,id,action==='hold'?'hold':'decide',data);
 if(run&&action!=='hold')id=s.args.find(x=>!api.done(x))?.id||'J';
 remember();render();window.scrollTo(0,0)}catch(e){warn(e.message)}
 }
}
let raw=null;try{raw=localStorage.getItem(key)}catch{}
try{const old=JSON.parse(raw);if(old){s=old.s?api.replay(old.s):null;id=old.id;draft=old.draft;memory=old.memory||[]}
 render()}catch(e){app.textContent='Saved review could not reload. Open an exported JSON or start a new review. '+e.message}

function runNotes(a,s){
 const rows=a===s.joint?s.args:[a];
 return '<section><h2>Automatic checks</h2>'+rows.map(x=>{
 const r=x.inspection;
 return '<details><summary>'+x.id+' · '+esc(x.answers[0]?.choice||r.kind)+' · '+r.notes.length+' word notes</summary><p>'+esc(r.reason)+'</p>'+(r.needs?'<p>'+esc('Needed · '+(r.needs.filter(n=>n.needed).map(n=>n.premise).join(', ')||'No single premise. More than one route works')+(r.needs.some(n=>!n.needed)?'. Each of these can be removed on its own · '+r.needs.filter(n=>!n.needed).map(n=>n.premise).join(', '):''))+'</p>':'')+
 '<pre>'+esc(s.paper.slice(x.start,x.end))+'</pre>'+r.notes.map(n=>'<p><b>'+esc(n.word)+'</b> · '+esc(n.sentence)+'</p>').join('')+
 '<details><summary>Coverage of the 13 rungs</summary>'+r.coverage.map(c=>'<p>'+esc(c.name+' · '+c.status)+'</p>').join('')+'</details></details>'
 }).join('')+(a===s.joint&&a.inspection.pairs.length?'<details><summary>Shared wording by pair</summary>'+a.inspection.pairs.map(pair=>'<p><b>'+esc(pair.left+' × '+pair.right)+'</b> · '+esc(pair.sharedTriggers.join(', ')||'No shared expressions')+'</p>').join('')+'</details>':'')+'</section>'
}
