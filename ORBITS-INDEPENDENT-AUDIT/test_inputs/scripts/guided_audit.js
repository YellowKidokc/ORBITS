// Independent browser audit of apps/guided. Usage: node guided_audit.js
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const A=path.resolve(__dirname,'../..'),R=path.resolve(A,'..'),out={};
(async()=>{
const b=await chromium.launch(); const url='file://'+R+'/apps/guided/index.html';
const open=async(w=1360,file=url)=>{const p=await b.newPage({viewport:{width:w,height:900},reducedMotion:'reduce',acceptDownloads:true});p.setDefaultTimeout(6000);p.errs=[];p.ext=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('request',r=>{if(/^http/.test(r.url()))p.ext.push(r.url().slice(0,80))});await p.goto(file);return p};
const dl=async(p,sel)=>{const [d]=await Promise.all([p.waitForEvent('download'),p.click(sel)]);return JSON.parse(fs.readFileSync(await d.path(),'utf8'))};
const T=async(n,f)=>{try{out[n]=await f()}catch(e){out[n]={ERROR:e.message.slice(0,400)}}};

// tabs, layout, original design comparison
await T('tabs',async()=>{const o={};for(const n of ['source','index'])for(const w of [1360,390]){
 const p=await open(w,'file://'+R+'/apps/guided/'+n+'.html');const navs=await p.$$eval('.nav-btn',a=>a.map(x=>x.dataset.nav));const r=[];
 for(const v of navs){await p.click(`.nav-btn[data-nav=${v}]`);await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(80);
  r.push([v,await p.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,height:document.documentElement.scrollHeight}))]);
  if(n==='index'||w===1360)await p.screenshot({path:`${A}/screenshots/${n==='source'?'kimi_original':'current'}_${w}_${v}.png`})}
 o[n+w]={navs,r,errors:p.errs,external:[...new Set(p.ext)]};await p.close()}return o});
await T('content_parity',async()=>{const g=async f=>{const p=await open(1360,'file://'+R+'/apps/guided/'+f);const o={};for(const v of ['ground','overview','general','moral','map','classifications','vocabulary','run','guided']){await p.evaluate(v=>nav(v),v);o[v]=await p.evaluate(v=>{const c=document.querySelector('#view-'+v).cloneNode(true);return c.textContent.replace(/\s+/g,' ').trim()},v)}const d=await p.evaluate(()=>JSON.stringify([DATA,GUIDED_DATA]));await p.close();return[o,d]};
 const [a,da]=await g('source.html'),[c,dc]=await g('index.html');const words=s=>new Set(s.split(/[^\p{L}\p{N}]+/u));const r={data_identical:da===dc};for(const k in a){const m=[...words(a[k])].filter(x=>!words(c[k]).has(x));r[k]={identical:a[k]===c[k],lenOrig:a[k].length,lenNow:c[k].length,missingWords:m.slice(0,20)}}return r});
await T('design_tokens',async()=>{const g=async f=>{const p=await open(1360,'file://'+R+'/apps/guided/'+f);const r=await p.evaluate(()=>{nav('guided');return Object.fromEntries(['body','h1','.g-hero .deck','.btn.primary','.nav-btn.on','.g-order-cell h3'].map(s=>{const e=document.querySelector(s.startsWith('h1')?'#view-guided h1, #view-guided h2':s);if(!e)return[s,null];const c=getComputedStyle(e);return[s,[c.fontFamily.slice(0,50),c.fontSize,c.color,c.backgroundColor].join('|')]}))});await p.close();return r};return{source:await g('source.html'),index:await g('index.html')}});

// chapters
await T('chapters',async()=>{const p=await open();const r={landing:await p.evaluate(()=>document.querySelector('.view:not([hidden])').id),chapters:[]};await p.click('.g-hero .primary');
 for(let i=0;i<6;i++){const c=p.locator('.g-chapter:visible');const id=await c.getAttribute('id');const a=c.locator('audio');const au=await a.evaluate(async a=>{await a.play();await new Promise(r=>setTimeout(r,400));const o={t:a.currentTime,dur:a.duration,err:a.error&&a.error.code};return o});
  r.chapters.push({n:await p.locator('.g-chapter:visible').count(),id,title:(await c.locator('h2,h3').first().innerText()).slice(0,70),audio:au});await p.waitForTimeout(100);await p.screenshot({path:`${A}/screenshots/chapter_${i+1}.png`});
  const nx=c.locator(':scope > .actions').last().locator('.primary');await nx.click();
  }r.afterLast=await p.evaluate(()=>document.querySelector('.view:not([hidden])').id);r.audioPausedOnExit=await p.$$eval('audio',a=>a.every(x=>x.paused));
 await p.goBack();r.back=await p.evaluate(()=>document.querySelector('.view:not([hidden])').id);
 // text buttons that point to hidden chapters
 await p.evaluate(()=>nav('guided'));r.deadGuideGo=await p.$$eval('[data-guide-go]',a=>a.filter(x=>!document.getElementById(x.dataset.guideGo)).map(x=>x.dataset.guideGo));
 r.hashChapters=[];for(const h of ['guide-human','simulation','spine','print','foo']){const q=await open(1360,url+'#'+h);r.hashChapters.push([h,await q.evaluate(()=>document.querySelector('.view:not([hidden])')?.id||null)]);await q.close()}
 const q=await b.newPage();await q.goto(url);await q.emulateMedia({media:'print'});r.printGuidedVisibleChapters=await q.$$eval('.g-chapter',a=>a.filter(x=>x.offsetHeight).length);await q.close();
 r.timelineButton=await (async()=>{const q=await open();await q.click('.g-hero button:nth-of-type(2)');await q.waitForTimeout(300);const o=await q.evaluate(()=>[...document.querySelectorAll('.g-chapter')].filter(x=>!x.hidden).map(x=>x.id));await q.close();return o})();
 r.errors=p.errs;await p.close();return r});

// simulation
await T('simulation',async()=>{const p=await open();await p.click('.nav-btn[data-nav=simulation]');const r={};
 r.operationsByAgent=await p.evaluate(()=>{const o={};[...who.options].forEach((_,i)=>{who.selectedIndex=i;who.onchange();o[who.value]=[what.options.length,[...what.options].filter(x=>x.disabled).length]});return o});
 r.combos=await p.evaluate(()=>{const c={},list=[];for(const a of DATA.permissionAgents)for(const m of DATA.permissionMatrix){who.value=a.agent;what.value=m.operation;document.querySelector('#testRole').click();const t=trials.at(-1);const rule=Object.entries(m.permissions).find(([k])=>k.replace(/^\d+\. /,'')===a.agent);if(!rule||rule[1]!==t.mark)throw Error('mismatch');c[t.result]=(c[t.result]||0)+1;if(t.mark!=='🟢')list.push([a.agent,m.operation,t.mark])}return{total:trials.length,c,list}});
 // does a prohibited / held operation change anything?
 r.stateBefore=await p.innerText('#moment');await p.evaluate(()=>{who.value='None';what.value='SETTLE'});await p.click('#testRole');r.stateAfter=await p.innerText('#moment');r.stateUnchangedByAnyOperation=r.stateBefore===r.stateAfter;
 r.conditionInput=await p.evaluate(()=>[...document.querySelectorAll('#view-simulation input,#view-simulation textarea,#view-simulation [type=checkbox]')].length);
 // branches
 const run=async a=>{await p.click('#restart');const m=[await p.innerText('#moment')];for(let i=0;i<3;i++){await p.click('#controls button');m.push(await p.innerText('#moment'))}await p.click(`#controls button:nth-child(${a==='gentle'?1:2})`);m.push(await p.innerText('#moment'));await p.click('#controls button');m.push(await p.innerText('#moment'));return m};
 const g=await run('gentle'),h=await run('harsh');r.gentle=g;r.harsh=h;r.sameUntilT3=JSON.stringify(g.slice(0,4))===JSON.stringify(h.slice(0,4));
 r.historyKept=(await dl(p,'#saveTests')).trials.filter(t=>t.readout).map(t=>[t.agent,t.operation,t.result]);
 await p.click('#restart');r.reset=(await p.innerText('#moment')).slice(0,30);r.historyAfterReset=await p.evaluate(()=>trials.length);
 // t3 -> history of a second harsh answer carries prior state?
 const h2=await run('harsh');r.secondHarshIdenticalText=JSON.stringify(h2)===JSON.stringify(h);
 await p.click('#restart');for(let i=0;i<3;i++)await p.click('#controls button');await p.screenshot({path:A+'/screenshots/simulation_t3.png'});
 await p.reload();await p.click('.nav-btn[data-nav=simulation]');r.trialsAfterReload=await p.evaluate(()=>trials.length);await p.close();return r});

// SPINE
await T('spine',async()=>{const p=await open();await p.click('.nav-btn[data-nav=spine]');const S=JSON.parse(fs.readFileSync(R+'/apps/guided/spine.json'));const r={};
 r.labels=await p.$$eval('#sheet summary',a=>a.map(x=>x.textContent.trim()));r.questionsExact=JSON.stringify(await p.$$eval('textarea[data-field=questions]',a=>a.map(x=>x.value)))===JSON.stringify(S.levels.map(l=>l.question));
 await p.screenshot({path:A+'/screenshots/spine_top.png'});r.parallelInOneRow=await p.$$eval('#sheet .split details',a=>a.map(x=>x.querySelector('summary').textContent.trim()));
 await p.locator('#sheet .split').scrollIntoViewIfNeeded();await p.screenshot({path:A+'/screenshots/spine_parallel.png'});
 // direction: does anything other than premise change?
 const before=await p.evaluate(()=>JSON.stringify([current.answers,current.questions]));await p.selectOption('#direction','top_down');r.directionChangesOnlyText=before===await p.evaluate(()=>JSON.stringify([current.answers,current.questions]));r.premise=await p.innerText('#premise');
 // bottom-up contamination: "God Is" in level 2 while bottom_up
 await p.click('#own');await p.selectOption('#direction','bottom_up');await p.evaluate(()=>document.querySelectorAll('#sheet details').forEach(d=>d.open=true));
 await p.fill('textarea[data-field=answers][data-i="1"]','God Is. Also God Is, counted again.');await p.fill('textarea[data-field=answers][data-i="12"]','Therefore God Is.');
 r.circularBottomUpWarning=await p.innerText('#progress');
 for(let i=0;i<13;i++)await p.fill(`textarea[data-field=answers][data-i="${i}"]`,'x');r.allX=await p.innerText('#progress');
 // changing definition reopens dependents?
 await p.fill('textarea[data-field=answers][data-i="2"]','A different definition');r.afterDefinitionChange=await p.innerText('#progress');
 await p.click('#example');r.exampleKeptOwnDraft=await p.evaluate(()=>drafts[1].answers[0]);
 // keystroke growth
 await p.click('#own');await p.evaluate(()=>{current.changes.length=0;const t=document.querySelector('textarea[data-field=answers][data-i="0"]');let s='';for(let i=0;i<3000;i++){s+='a';t.value=s;t.dispatchEvent(new Event('input',{bubbles:true}))}});
 const j=await dl(p,'#saveReview');const js=JSON.stringify(j,null,2);r.typed3000chars={changes:j.review.changes.length,exportBytes:js.length};
 await p.click('#saveReview + button');await p.waitForSelector('#formats:visible',{timeout:60000});r.typed3000chars.ready=await p.innerText('#ready');
 // reload loss + reimport
 r.beforeunloadGuard=await p.evaluate(()=>!!window.onbeforeunload);await p.reload();await p.click('.nav-btn[data-nav=spine]');await p.click('#own');r.answersAfterReload=await p.evaluate(()=>current.answers.filter(Boolean).length);
 r.fileInputsInSpineView=await p.locator('#view-spine input[type=file]').count();await p.close();return r});

// JSON into the report kit
const kit=async(p,obj,name='t.json')=>{await p.evaluate(()=>nav('print'));await p.setInputFiles('#paperFile',{name,mimeType:'application/json',buffer:Buffer.from(typeof obj==='string'?obj:JSON.stringify(obj))});await p.waitForFunction(()=>!document.querySelector('#ready').textContent.startsWith('Preparing')&&document.querySelector('#ready').textContent);await p.waitForTimeout(60);return{msg:await p.innerText('#ready'),ok:await p.locator('#formats').isVisible()}};
await T('json_inputs',async()=>{const p=await open();const S=JSON.parse(fs.readFileSync(R+'/apps/guided/spine.json')),r={};const base={argument:'A',direction:'bottom_up',questions:S.levels.map(l=>l.question),answers:S.levels.map((_,i)=>'Answer '+(i+1)),changes:[]};
 const cases={malformed:'{bad',array:'[]',nulls:'null',number:'5',twelve:{...base,answers:base.answers.slice(1)},nonstring:{...base,answers:base.answers.map((x,i)=>i?x:null)},reordered:{levels:[...S.levels].reverse()},badDirection:{...base,direction:'sideways'},standard:S,review:{standard:S,review:base},trialsEmpty:{trials:[]},trialsBad:{trials:[{agent:1}]},run:{run_id:'X'},
 loops:fs.existsSync(A+'/test_outputs/loops_review.json')?JSON.parse(fs.readFileSync(A+'/test_outputs/loops_review.json')):null,dual:fs.existsSync(A+'/test_outputs/dual_review_export.json')?JSON.parse(fs.readFileSync(A+'/test_outputs/dual_review_export.json')):null};
 for(const k in cases){if(cases[k]===null)continue;r[k]=await kit(p,cases[k])}
 // report JSON back into kit and back into shell
 await kit(p,cases.review);const rep=await dl(p,'#kitJSON');r.reportJsonBackIntoKit=await kit(p,rep);
 await kit(p,cases.review);const c=rep.companion;r.reportFields={answers:c.levels.filter(l=>l.answer).length,top_down:c.levels.filter(l=>l.top_down).length,bottom_up:c.levels.filter(l=>l.bottom_up).length,depends_on:c.levels.filter(l=>l.depends_on.length).length,record_ids:c.levels.filter(l=>l.record_ids.length).length,arguments:c.arguments.length,people:c.people.length,spans:c.spans.length,recheck_queue:c.recheck_queue?.length,review:c.review,history_keys:Object.keys(c).filter(k=>/hist|log|rev/i.test(k)).map(k=>[k,Array.isArray(c[k])?c[k].length:typeof c[k]]),source_text_is_json:c.source_text.trim().startsWith('{')};
 const [pop]=await Promise.all([p.context().waitForEvent('page'),p.click('#previewPaper')]);await pop.waitForLoadState();
 const imp=async o=>{await pop.click('#import-open');await pop.fill('#json-text',typeof o==='string'?o:JSON.stringify(o));await pop.click('#json-apply');await pop.waitForTimeout(150);const e=await pop.innerText('#json-error').catch(()=>'' );if(await pop.locator('#json-dialog').isVisible())await pop.click('#json-close');return e||'accepted'};
 r.shell_roundtrip=await imp(rep);const t=JSON.parse(JSON.stringify(rep));t.companion.source_text+=' ';r.shell_tampered=await imp(t);const t2=JSON.parse(JSON.stringify(rep));t2.companion.levels[0].answer='TAMPERED ANSWER';r.shell_tampered_answer=await imp(t2);r.shell_missing=await imp({version:'orbits-integrated/0.2',companion:{}});const t3=JSON.parse(JSON.stringify(rep));delete t3.companion.levels[4].answer;r.shell_missing_answer=await imp(t3);
 r.errors=p.errs;await p.close();return r});
await T('run_import',async()=>{const p=await open();await p.evaluate(()=>nav('run'));const r={};const f=async o=>{await p.setInputFiles('#run-file',{name:'r.json',mimeType:'application/json',buffer:Buffer.from(typeof o==='string'?o:JSON.stringify(o))});await p.waitForTimeout(150);return[await p.innerText('#run-error').catch(()=>''),await p.evaluate(()=>RUN.run_id)]};
 r.bad=await f('{x');r.noId=await f({a:1});r.minimal=await f({run_id:'MIN'});r.junk=await f({run_id:'JUNK',claims:'string',verdict:5});r.afterJunk=await p.evaluate(()=>document.querySelector('#view-run').innerText.length);await p.reload();r.afterReload=await p.evaluate(()=>RUN.run_id);r.errors=p.errs;await p.close();return r});

// PDFs
await T('pdf',async()=>{const S=JSON.parse(fs.readFileSync(R+'/apps/guided/spine.json')),r={};
 const para=n=>Array.from({length:n},(_,i)=>`Paragraph ${i+1}. The definition is checked against the evidence, then the inference is checked against the definition, and nothing is settled by repetition alone.`).join('\n\n');
 const mk=(n,x={})=>({review:{argument:n,direction:'bottom_up',questions:S.levels.map(l=>l.question),answers:S.levels.map((_,i)=>'Answer '+(i+1)),changes:[],...x}});
 const cases={
  spine_self:{review:JSON.parse(fs.readFileSync(R+'/apps/guided/audit.json'))},
  missing_answers:mk('Missing answers',{answers:S.levels.map((_,i)=>i===3?'Only a proposition':'')}),
  unicode_math:mk('Unicode ∇·χ — Λόγος אמת',{answers:S.levels.map((_,i)=>['∇βTᵅᵝ = 0','C = A·log₂(1 + T/D)','ἀγάπη / אֱמֶת / 真理','∀x∃y (x ≤ y) → ¬P ∨ Q','<b>not bold</b> & "quotes" \u2028 </script>','∫₀^∞ e^{−x²}dx = √π/2','👨‍👩‍👧 𝔽ℝ','Γ_sin = G²ψ⁵/(192π³)','|'.repeat(5),'','Ψ⟨χ|ρ⟩','Σ','END-MARKER'][i])}),
  conflicting:mk('Conflicting',{answers:S.levels.map((_,i)=>i===6?'Evidence E1 supports P.\nEvidence E2 contradicts P.':i===12?'Reviewer A: holds. Reviewer B: fails. Unresolved.':'Answer '+(i+1))}),
  long_unbroken:mk('Unbroken',{answers:S.levels.map((_,i)=>i===2?'X'.repeat(6000)+'TAIL':'ok')}),
  p25:mk('Twenty five',{answers:S.levels.map((_,i)=>para(8)+`\nMARK${i+1}END`)}),p50:mk('Fifty',{answers:S.levels.map((_,i)=>para(24)+`\nMARK${i+1}END`)}),p100:mk('Hundred',{answers:S.levels.map((_,i)=>para(56)+`\nMARK${i+1}END`)}),
  big_history:mk('Large history',{changes:Array.from({length:1500},(_,i)=>({time:'2026-12-26T00:00:00Z',field:'answers',level:3,before:'v'+i,after:'v'+(i+1)}))}),
  sim:{trials:Array.from({length:120},(_,i)=>({time:'2026-12-26T00:00:00Z',agent:'Person — Self',operation:'SELECT',result:i%2?'harsh':'gentle',readout:'Readout '+i,state:'State '+i}))}};
 const p=await open();cases.run=await p.evaluate(()=>RUN);
 for(const k in cases){const t0=Date.now();fs.writeFileSync(`${A}/test_inputs/report_${k}.json`,JSON.stringify(cases[k],null,1));const m=await kit(p,cases[k]);if(!m.ok){r[k]=m;continue}const [pop]=await Promise.all([p.context().waitForEvent('page'),p.click('#previewPaper')]);await pop.waitForLoadState();await pop.evaluate(()=>document.fonts.ready);if(k==='spine_self'){await pop.setViewportSize({width:1360,height:900});await pop.screenshot({path:A+'/screenshots/report_screen.png'})}await pop.pdf({path:`${A}/sample_reports/${k}.pdf`,format:'Letter',printBackground:true});r[k]={ms:Date.now()-t0};await pop.close()}
 await p.close();return r});
fs.writeFileSync(A+'/test_outputs/guided_audit.json',JSON.stringify(out,null,1));console.log('done',Object.entries(out).filter(([k,v])=>v.ERROR).map(([k,v])=>k+': '+v.ERROR).join('\n'));await b.close()})();
