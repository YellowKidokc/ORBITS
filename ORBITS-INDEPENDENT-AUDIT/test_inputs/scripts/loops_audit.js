// Independent audit of apps/review_loops engine using the committed starter edition.
const fs=require('fs'),path=require('path');const A=path.resolve(__dirname,'../..'),R=path.resolve(A,'..');
const machine=require(R+'/apps/review_loops/engine.js');const c=JSON.parse(fs.readFileSync(R+'/apps/review_loops/public/index.html','utf8').match(/const config=(.*);/)[1]);const m=machine(c),o={};
const run=(...l)=>{let s=0;const sp=l.map((t,i)=>{const x={title:'Arg '+(i+1),start:s,end:s+t.length};s+=t.length+1;return x});return m.start(l.join('\n'),sp,'run')};
const V=(...l)=>{const s=run(...l);return{args:s.args.map(a=>[a.inspection.kind,a.inspection.ok,a.inspection.reason]),joint:[s.joint.inspection.ok,s.joint.inspection.reason]}};
o.modus_ponens=V('Premise: P. Premise: P -> Q. Conclusion: Q.');o.contrapositive_equivalent=V('Premise: P. Premise: !Q -> !P. Conclusion: Q.');
o.affirming_consequent=V('Premise: Q. Premise: P -> Q. Conclusion: P.');o.circular=V('Premise: P. Conclusion: P.');o.circular_two_step=V('Premise: P -> Q. Premise: Q -> P. Premise: P. Conclusion: Q.');
o.circular_disguised=V('Premise: P. Premise: P -> P. Conclusion: P.');o.contradictory_premises=V('Premise: P. Premise: !P. Conclusion: Q.');
o.clock=V('Same day. Aaron at 12:14. June at 12:15. Conclusion: Aaron before June.');o.clock_paraphrase=V('Same day. Aaron at 12:14. June at 12:15. Conclusion: June after Aaron.');o.clock_prose=V('Aaron arrived at 12:14 and June at 12:15, so Aaron came first.');
o.irrelevant_times=V('Same day. Aaron at 12:14. June at 12:15. Conclusion: June before Aaron.');
o.joint_conflict=V('Premise: P. Premise: P -> Q. Conclusion: Q.','Premise: !P. Premise: !P -> R. Conclusion: R.');
o.joint_circle=V('Premise: P. Premise: P -> Q. Conclusion: Q.','Premise: Q. Premise: Q -> P. Conclusion: P.');
o.mixed=V('Premise: P. Premise: P -> Q. Conclusion: Q.','Because cats are animals, cats are mortal.');
o.prose_all=V('All systems passed. Therefore the design is safe.');o.prose_some=V('Some systems passed. Therefore the design is safe.');o.prose_missing=V('Therefore the design is safe.');
const w=['all','some','must','may','necessary','sufficient','before','after','proves','suggests','causes','correlates','is','resembles','only','unless','except','never','not','every','cannot','could'];
o.lexicon_hits=Object.fromEntries(w.map(x=>[x,m.scan(`The claim ${x} holds here.`).map(f=>f.hits.map(h=>h.roles)).flat(2)]));
o.lexicon_size=c.terms.length;
// guided queue: tasks for two arguments
const two='Only if Tess arrives before noon. She must not wait.\nAll samples passed.';const g=m.start(two,[{title:'a',start:0,end:52},{title:'b',start:53,end:two.length}]);o.guided_two={A1:g.args[0].tasks.map(t=>t.type+(t.word?':'+t.word:'')),A2:g.args[1].tasks.map(t=>t.type+(t.word?':'+t.word:'')),J:g.joint.tasks.map(t=>t.type),jointBlocked:m.current(g,'J')===null};
// can a reviewer push an unsupported gap to Supported with junk?
const s=run('The moon is cheese. Therefore grace is conserved.');m.record(s,'A1','decide',{choice:'Supported within scope',evidence:'x',reason:'x'});o.junk_support={done:m.done(s.args[0]),answer:s.args[0].answers[0]};
// does anything enforce that a claimed wording grade is right?
o.grade={over:m.grade({mode:m.modes[0],asserted:m.levels[4],justified:m.levels[1]}),under:m.grade({mode:m.modes[0],asserted:m.levels[0],justified:m.levels[3]}),aligned:m.grade({mode:m.modes[0],asserted:m.levels[2],justified:m.levels[2]}),diffRel:m.grade({mode:m.modes[1],asserted:'Identity',justified:'Analogy'})};o.levels=m.levels;o.modes=m.modes;
fs.writeFileSync(A+'/test_outputs/loops_review.json',JSON.stringify(s,null,1));o.replay=JSON.stringify(m.replay(JSON.parse(JSON.stringify(s))))===JSON.stringify(s);
const bad=JSON.parse(JSON.stringify(s));bad.paper=bad.paper.replace('moon','sun');bad.args.forEach(a=>{});try{m.replay(bad);o.tampered='accepted'}catch(e){o.tampered=e.message}
const big='The system must pass because all checks were done. '.repeat(4000);let t=Date.now();const bs=m.start(big,[{title:'x',start:0,end:big.length}],'run');o.long200k={chars:big.length,ms:Date.now()-t,notes:bs.args[0].inspection.notes.length,exportMB:+(JSON.stringify(bs).length/1e6).toFixed(1)};
fs.writeFileSync(A+'/test_outputs/review_loops_engine.json',JSON.stringify(o,null,1));console.log('ok')
