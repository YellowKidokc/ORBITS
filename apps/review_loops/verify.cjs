const machine=require('./engine.js'),fs=require('node:fs'),assert=require('node:assert/strict');
for(const f of ['Review.html','public/index.html']){
 const c=JSON.parse(fs.readFileSync(f,'utf8').match(/const config=(.*);/)[1]);
 const m=machine(c);
 const text='Only if Tess arrives before noon. Next sentence.';
 const spans=[1,2,3].map(i=>({title:'Example '+i,start:0,end:text.length}));
 const s=m.start(text,spans);
 assert.equal(m.current(s,'A1').word,'Only if');
 assert.equal(m.current(s,'A1').hits.length>=3,true);
 assert(!m.current(s,'A1').sentence.includes('Next'));
 assert.throws(()=>m.record(s,'J','decide',{choice:'Independent',reason:'Wait'}));
 assert.throws(()=>m.record(s,'A1','decide',{choice:'A',reason:'No second branch'}));
 m.record(s,'A1','hold',{reason:'Not sure'});
 assert.equal(s.args[0].answers.length,0);
 const grade={assertion:'This test asserts two arrivals.',trigger:'before',mode:m.modes[0],asserted:m.levels[4],justified:m.levels[1],confirmed:'Overstatement',evidence:'Test case only'};
 assert.equal(m.grade({...grade,asserted:m.levels[0]}),'Understatement');
 assert.equal(m.grade({...grade,mode:m.modes[1]}),'Different relationship');
 const drive=id=>{
  while(m.current(s,id)){
   const type=m.current(s,id).type;
   if(type==='rung'||type==='joint'){
     assert.throws(()=>m.record(s,id,'decide',{choice:'Broken',reason:'no grade'}));
     assert.throws(()=>m.record(s,id,'decide',{...grade,choice:'Broken',reason:'bad span',trigger:'invented'}));
   }
   m.record(s,id,'decide',{...(['rung','joint'].includes(type)?grade:{}),choice:type==='fork'?'A':type==='pair'?'Conflict':'Broken',reason:'test only',a:'one',b:'two',effectA:'Neutral',effectB:'Weakens'});
  }
 };
 drive('A2');assert(!m.current(s,'J'));assert(!s.args[0].answers.length);
 drive('A1');drive('A3');assert.equal(s.joint.tasks.length,16);drive('J');
 assert(m.done(s.joint));
 m.record(s,'A2','reopen',{index:0,reason:'correction'});
 assert(!m.current(s,'J')&&!s.joint.answers.length&&m.done(s.args[0]));
 assert.deepEqual(m.replay(JSON.parse(JSON.stringify(s))),s);
 console.log(f,'pass');
}
{
 const config=JSON.parse(fs.readFileSync('Review.html','utf8').match(/const config=(.*);/)[1]);
 const m=machine(config);
 function run(...lines){
   let start=0;
   const spans=lines.map(title=>{const end=start+title.length,item={title,start,end};start=end+1;return item});
   return m.start(lines.join('\n'),spans,'run');
 }
 // Several starting premises: which does the conclusion need?
 const needs=t=>{const x=run(t).args[0].inspection;return x.ok&&x.needs.filter(n=>n.needed).map(n=>n.premise).join()};
 assert.equal(needs('Premise: G. Premise: M. Premise: G & M -> R. Conclusion: R.'),'G,M,G & M -> R');
 assert.equal(needs('Premise: G. Premise: M. Premise: G -> R. Conclusion: R.'),'G,G -> R');
 assert.equal(needs('Premise: G. Premise: M. Premise: G -> R. Premise: M -> R. Conclusion: R.'),'');
 assert.equal(run('Premise: G. Premise: G & M -> R. Conclusion: R.').args[0].inspection.ok,false);
 assert.match(run('Premise: G. Premise: M. Premise: G -> R. Premise: M -> !R. Conclusion: R.').args[0].inspection.reason,/premises conflict/);
 const p='Premise: P. Premise: P -> Q. Conclusion: Q.';
 const q='Premise: !P. Premise: !P -> R. Conclusion: R.';
 const t='Same day. Aaron at 12:14. June at 12:15. Conclusion: Aaron before June.';
 let s=run(t,t.replaceAll('Aaron','Russ'));
 assert(s.args.every(m.done)&&m.done(s.joint)&&!s.events.length);
 assert.deepEqual(m.replay(s),s);
 s=run(p,q);
 assert(s.args.every(m.done)&&m.current(s,'J').type==='gap'&&s.joint.inspection.models===0);
 s=run('Premise: Q. Premise: P -> Q. Conclusion: P.',p);
 assert(s.args[0].inspection.counter&&m.done(s.args[1])&&!m.current(s,'J'));
 const decision={choice:'Supported within scope',evidence:'Source',reason:'Explanation'};
 assert.throws(()=>m.record(s,'A1','decide',decision));
 for(const text of [t.replace('12:15','12:14'),t.replace('Same day. ',''),t+' Except on Monday.',p.replace('Conclusion: Q','Conclusion: P'),'It seems likely that he may have been there.']){
   s=run(text);
   assert(m.current(s,'A1').type==='gap');
   m.record(s,'A1','hold',{reason:'unresolved'});
   assert(!m.done(s.args[0]));
   assert.deepEqual(m.replay(s),s);
 }
 // Mutual support, direct and through a contrapositive, never passes.
 for(const pair of [[p,'Premise: Q. Premise: Q -> P. Conclusion: P.'],
   ['Premise: A -> B. Premise: B -> C. Conclusion: A -> C.','Premise: !C -> !A. Premise: C -> B. Conclusion: A -> B.']]){
   s=run(...pair);
   assert(s.args.every(m.done)&&m.current(s,'J').type==='gap');
   assert.deepEqual(s.joint.inspection.circular,['A1','A2']);
   assert.throws(()=>m.record(s,'J','decide',{...decision}),/only support each other/);
   assert.deepEqual(m.replay(s),s);
 }
 // A chain that borrows a proved conclusion is sound.
 s=run(p,'Premise: Q. Premise: Q -> R. Conclusion: R.');
 assert(m.done(s.joint)&&s.joint.inspection.ok);
 // A detailed review saved under the earlier questions still opens.
 const before=machine({...config,steps:config.earlierSteps[0],earlierSteps:[]});
 const saved=before.start(p,[{title:'Old',start:0,end:p.length}]);
 assert.deepEqual(m.replay(JSON.parse(JSON.stringify(saved))),saved);
 console.log('Automatic gates passed')
}
