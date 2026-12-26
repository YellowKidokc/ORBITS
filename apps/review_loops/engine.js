// Only explicit, bounded input languages earn a mechanical verdict.
// Never use a lexical hit or lack of hits as evidence of validity.
function inspectRun(paper,args,steps,scan){
 const result=[],pairs=[];
 const gap=(question,quote)=>({type:'gap',question,quote});
 function prove(lines,targets){
   const vars=[...new Set(lines.concat(targets).join('').match(/[A-Z]/g)||[])];
   if(vars.length>12)return {ok:false,reason:'More than 12 symbols. Check this derivation separately.'};
   let models=0,counter=null;
   for(let n=0;n<2**vars.length;n++){
     const model=Object.fromEntries(vars.map((k,i)=>[k,Boolean(n&(1<<i))]));
     const atom=x=>x.startsWith('!')?!model[x[1]]:model[x];
     const valid=x=>{const [a,b]=x.split(' -> ');return b===undefined?atom(a):!a.split(' & ').every(atom)||atom(b)};
     if(!lines.every(valid))continue;
     models++;
     if(!counter&&!targets.every(valid))counter=model;
   }
   return {ok:models>0&&!counter,models,counter,reason:!models?'The premises conflict. No assignment satisfies them.':counter?'At least one assignment satisfies the premises and defeats the conclusion.':'Every assignment satisfying the stated premises also satisfies the conclusion.'};
 }
 function checkTimes(facts,tests){
   const times=new Map();
   for(const [event,time] of facts){
     if(times.has(event)&&times.get(event)!==time)return {ok:false,reason:'Conflicting times for '+event+'. Confirm event identity and dates.'};
     times.set(event,time);
   }
   for(const [a,op,b] of tests){
     if(!times.has(a)||!times.has(b))return {ok:false,reason:'Missing an exact time for '+(!times.has(a)?a:b)+'.'};
     const x=times.get(a),y=times.get(b);
     if(x===y)return {ok:false,reason:'Both times fall in the same minute. Strict order is unknown.'};
     if(!(op==='before'?x<y:x>y))return {ok:false,reason:'The stated order conflicts with the recorded times.'};
   }
   return {ok:true,reason:'The stated order follows from the supplied same-day clock readings.'};
 }
 for(const a of args){
   const text=paper.slice(a.start,a.end);
   const lines=text.trim().split(/\.\s+|\r?\n+/).map(x=>x.trim().replace(/\.$/,'')).filter(Boolean);
   const targets=lines.filter(x=>/^(Conclusion:|Therefore\b|Thus\b|Hence\b)/i.test(x));
   const notes=scan(text);
   const row={id:a.id,notes,targets,kind:'open',ok:false,reason:targets.length?'No supported mechanical rule covers this full passage. Check the stated conclusion against the evidence.':'No explicit conclusion identified. Mark its wording or document why none is required.'};
   // Only a fully matched block, with premises first, is eligible.
   const logic=lines.map(x=>x.match(/^(Premise|Conclusion): (!?[A-Z](?:(?: & !?[A-Z])* -> !?[A-Z])?)$/));
   const clocks=lines.slice(1).map(x=>x.match(/^([A-Za-z][A-Za-z0-9_-]*) at ((?:[01]\d|2[0-3]):[0-5]\d)$/)||x.match(/^Conclusion: ([A-Za-z][A-Za-z0-9_-]*) (before|after) ([A-Za-z][A-Za-z0-9_-]*)$/));
   if(logic.length>1&&logic.every(Boolean)&&logic[0][1]==='Premise'&&logic.at(-1)[1]==='Conclusion'&&logic.slice(0,-1).every(m=>m[1]==='Premise')){
     row.kind='boolean';row.facts=logic.slice(0,-1).map(m=>m[2]);row.tests=[logic.at(-1)[2]];
     Object.assign(row,prove(row.facts,row.tests));
     // Take each premise away in turn. One the conclusion survives without is not needed.
     if(row.ok)row.needs=row.facts.map((f,i)=>({premise:f,needed:!prove(row.facts.filter((x,j)=>j!==i),row.tests).ok}));
     if(row.facts.includes(row.tests[0]))Object.assign(row,{ok:false,reason:'The conclusion repeats a premise. No independent justification has been checked.'});
   }else if(lines[0]==='Same day'&&clocks.length>=2&&clocks.at(-1)?.length===4&&clocks.slice(0,-1).every(m=>m?.length===3)){
     row.kind='clock';row.facts=clocks.slice(0,-1).map(m=>m.slice(1));row.tests=[clocks.at(-1).slice(1)];
     Object.assign(row,checkTimes(row.facts,row.tests));
   }
   row.coverage=steps.map(([name],i)=>({name,status:i===3&&targets.length?'Explicit wording located':i===5&&row.ok?'Verified under stated inputs':i===5?'Unresolved':'Not mechanically assessed'}));
   result.push(row);
   a.inspection=row;
   a.tasks=row.ok?[]:[gap(row.reason,targets.join('\n')||text)];
 }
 // Prepare pair observations; current() blocks any joint decision until local gaps close.
 for(const [i,x] of result.entries())for(const y of result.slice(i+1)){
   const common=new Set(x.notes.map(n=>n.word.toLowerCase()));
   pairs.push({left:x.id,right:y.id,sharedTriggers:[...new Set(y.notes.map(n=>n.word.toLowerCase()).filter(w=>common.has(w)))]});
 }
 const joint={pairs,ok:false,reason:'Check dependencies and possible conflicts across the reviewed arguments. A local decision alone cannot establish joint consistency.'};
 const facts=result.flatMap(x=>x.facts||[]),tests=result.flatMap(x=>x.tests||[]);
 if(result.length===1)Object.assign(joint,{ok:true,reason:'One argument. No cross-argument conclusion requested.'});
 else if(result.every(x=>x.ok&&x.kind==='boolean')){
   Object.assign(joint,prove(facts,tests));
   // A premise that another argument concludes is borrowed. Every conclusion must
   // still follow once borrowed premises are set aside, or the support is circular.
   if(joint.ok){
     const same=(a,b)=>a===b||(prove([a],[b]).ok&&prove([b],[a]).ok);
     const grounds=result.flatMap(x=>x.facts.filter(f=>!result.some(y=>y!==x&&same(f,y.tests[0]))));
     const circular=result.filter(x=>!prove(grounds,x.tests).ok).map(x=>x.id);
     if(circular.length)Object.assign(joint,{ok:false,circular,reason:'Circular support between '+circular.join(', ')+'. Each conclusion rests on a premise that another of these arguments was meant to establish. Supply independent grounds.'});
   }
 }
 else if(result.every(x=>x.ok&&x.kind==='clock'))Object.assign(joint,checkTimes(facts,tests));
 return {inspection:joint,tasks:joint.ok?[]:[gap(joint.reason,'Combined review')]};
}

// Pure review machine. There is no rule for automatically selecting a reading.
function machine(config) {
 const terms=new Map();
 for(const [word,role,q,source,kind] of config.terms){
   if(kind!=='literal')continue;
   const key=word.toLowerCase();
   if(!terms.has(key))terms.set(key,new Set());
   terms.get(key).add(role+' · '+q+' ('+source+')');
 }
 const matchers=Array.from(terms,([word,roles])=>{
   const source=word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ +/g,'\\s+').replaceAll("'", "['’]");
   return [word,new RegExp('(?<![\\p{L}\\p{N}_])'+source+'(?![\\p{L}\\p{N}_])','giu'),[...roles]];
 });
 function scan(text){
   const forks=[];
   for(const {segment,index} of new Intl.Segmenter('en',{granularity:'sentence'}).segment(text)){
     const matches=[];
     for(const [word,re,roles] of matchers){
       for(const m of segment.matchAll(re)) matches.push({word,roles,start:m.index,end:m.index+m[0].length});
     }
     matches.sort((a,b)=>a.start-b.start||b.end-a.end);
     const groups=[];
     for(const m of matches){
       let g=groups.at(-1);
       if(!g||m.start>=g.end){g={start:m.start,end:m.end,hits:[]};groups.push(g)}
       g.hits.push(m);g.end=Math.max(g.end,m.end);
     }
     for(const g of groups)forks.push({type:'fork',sentence:segment,offset:index,start:index+g.start,end:index+g.end,
       word:segment.slice(g.start,g.end),hits:g.hits});
   }
   return forks;
 }
 const stepTasks=(joint,steps)=>steps.map(([name,q],i)=>({type:joint?'joint':'rung',name,number:i+1,q}));
 function start(paper,spans,mode='guided',steps=config.steps){
   if(!paper.trim()||!spans.length)throw Error('Mark at least one argument.');
   const args=spans.map(({start,end,title},i)=>{
     if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>paper.length||end<=start||!paper.slice(start,end).trim()||!title.trim())throw Error('Check argument spans and titles.');
     const text=paper.slice(start,end);
     return {id:'A'+(i+1),start,end,title,tasks:mode==='run'?[]:[...scan(text),...stepTasks(false,steps)],answers:[]};
   });
   if(mode==='run'){
     const review=inspectRun(paper,args,config.steps,scan);
     return {version:3,edition:config.edition,created:new Date().toISOString(),paper,args,
       joint:{id:'J',title:'Combined review',...review,answers:[]},events:[]};
   }
   const tasks=[];
   for(const a of args)for(const b of args.slice(args.indexOf(a)+1))tasks.push({type:'pair',left:a.id,right:b.id});
   return {version:2,edition:config.edition,created:new Date().toISOString(),paper,args,
     joint:{id:'J',title:'Combined review',tasks:[...tasks,...stepTasks(true,steps)],answers:[]},events:[]};
 }
 const done=a=>a.answers.length===a.tasks.length;
 function lane(s,id){return [...s.args,s.joint].find(a=>a.id===id)}
 function current(s,id){
   if(id==='J'&&!s.args.every(done))return null;
   const a=lane(s,id);return a.tasks[a.answers.length]||null;
 }
 // A direction is meaningful only after the reviewer confirms comparability.
 const levels=['Tentative possibility','Plausible','Supported','Established within scope','Conclusive within scope'];
 const modes=['Same relation and scope','Different relationship','Scope mismatch','Incomparable','No applicable assertion'];
 function grade(data){
   if(!modes.includes(data.mode))return '';
   if(data.mode!==modes[0])return data.mode;
   const a=levels.indexOf(data.asserted),j=levels.indexOf(data.justified);
   if(a<0||j<0)return '';
   return a===j?'Aligned':a>j?'Overstatement':'Understatement';
 }
 function checkForce(s,id,data){
   const variance=grade(data);
   if(!variance||!data.assertion?.trim()||!data.evidence?.trim())
     throw Error('Complete the wording review or save an open question.');
   if(data.mode==='No applicable assertion'){
     if(data.choice!=='Outside scope')throw Error('Choose Outside scope for an inapplicable assertion.');
   }else{
     if(!data.asserted?.trim()||!data.justified?.trim())throw Error('Describe both relationships or hold this step.');
     if(!data.trigger?.trim())throw Error('Quote the trigger or select implicit wording.');
     if(data.trigger!=='[implicit]'){
       const args=id==='J'?s.args:[lane(s,id)];
       data.locations=[];
       for(const a of args){
        const text=s.paper.slice(a.start,a.end);
        for(let pos=text.indexOf(data.trigger);pos>=0;pos=text.indexOf(data.trigger,pos+data.trigger.length))
          data.locations.push({lane:a.id,start:a.start+pos,end:a.start+pos+data.trigger.length});
       }
       if(!data.locations.length)throw Error('The trigger must occur verbatim in a reviewed passage.');
     }
   }
   if(!data.confirmed||data.confirmed!==variance)throw Error('Check the comparison and confirm it, or save a hold.');
   data.variance=variance;
 }
 function record(s,id,action,data){
   const a=lane(s,id),task=current(s,id),why=data.reason?.trim();
   if(!why)throw Error('Record a reason or an open question first.');
   const ix=a.answers.length;
   if(action==='reopen'){
     if(!Number.isInteger(data.index)||data.index<0||data.index>=ix)throw Error('Select an existing decision.');
     const removed=a.answers.splice(data.index);
     const joint=id==='J'?[]:s.joint.answers.splice(0);
     data={index:data.index,reason:why,removed,joint,trigger:a.tasks[data.index].word||null};
   }else{
     if(!task)throw Error('Review blocked or finished.');
     if(action==='decide'){
       if(task.type==='gap'){
         if(!['Supported within scope','Rejected','No conclusion required'].includes(data.choice)||!data.evidence?.trim())throw Error('Cite your basis and choose a decision, or leave the gap open.');
         if(data.choice==='Supported within scope'&&a.inspection.circular)throw Error('These arguments only support each other. Reject the combined result or start a new run with independent grounds.');
         if(data.choice==='Supported within scope'&&(a.inspection.counter||a.inspection.models===0||a.inspection.reason.startsWith('Conflicting times')||a.inspection.reason.startsWith('The stated order conflicts')))throw Error('A counterexample or contradiction remains. Reject the inference or start a new run with corrected inputs.');
         if(id==='J'&&data.choice==='Supported within scope'&&s.args.some(x=>x.answers.some(v=>v.choice==='Rejected')))throw Error('Resolve rejected premises before accepting the combined result.');
         data.authority='Reviewer';
       }else if(task.type==='fork'){
         if(data.choice!=='Irrelevant'&&(!['A','B','Equivalent'].includes(data.choice)||!data.a?.trim()||!data.b?.trim()||data.a.trim().toLowerCase()===data.b.trim().toLowerCase()||![data.effectA,data.effectB].every(v=>['Strengthens','Weakens','Neutral','Changes claim','Unclear'].includes(v))))throw Error('Enter two distinct readings, both effects and your decision.');
       }else if(!(task.type==='pair'?['Compatible','Depends on','Conflict','Independent','Shared premise']:['Supported','Conditional','Broken','Outside scope']).includes(data.choice))throw Error('Select a finding or pause.');
       if(task.type==="rung"||task.type==="joint")checkForce(s,id,data);
       a.answers.push({...data,event:s.events.length});
     }else if(action!=='hold')throw Error('Unknown action.');
   }
   s.events.push({at:new Date().toISOString(),lane:id,index:ix,action,data});
 }
 function replay(saved){
   if(![2,3].includes(saved.version)||saved.edition!==config.edition)throw Error('Use the original edition and version. Version 1 files require the previous app.');
   // Reviews saved under an earlier question set reopen with the questions they answered.
   const asked=saved.version===2?saved.joint.tasks.filter(t=>t.type==='joint'):[];
   const steps=[config.steps,...(config.earlierSteps||[])].find(set=>asked.every((t,i)=>t.q===set[i]?.[1]))||config.steps;
   const s=start(saved.paper,saved.args,saved.version===3?"run":"guided",steps);s.created=saved.created;
   // Reviews saved before the needs list existed remain valid.
   const checked=x=>JSON.stringify({...x,needs:undefined});
   for(const a of [...s.args,s.joint]){
    const old=lane(saved,a.id);
    if(saved.version===3&&checked(old.inspection)!==checked(a.inspection))throw Error('Changed input or check. Start a fresh run.');
    if(JSON.stringify(old.tasks)!==JSON.stringify(a.tasks))throw Error('Different rules or sentence boundaries. Preserve this file and review it in the original version.');
   }
   for(const e of saved.events){record(s,e.lane,e.action,e.data);s.events.at(-1).at=e.at}
   return s;
 }
 return {levels,modes,grade,start,scan,done,current,lane,record,replay};
}
if(typeof module!=='undefined')module.exports=machine;
