"""Independent audit of apps/dual_review (Python readers, queue, persistence). No network."""
import sys,json,tempfile,time,sqlite3,threading,os
from pathlib import Path
A=Path(__file__).resolve().parents[2];R=A.parent
sys.dont_write_bytecode=True
sys.path[:0]=[str(R/'apps/dual_review')]
import engine as e, cues, relations, re
os.environ.pop('DEEPSEEK_API_KEY',None)
out={}
split=lambda t:[s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+",t) if s.strip()]
def grid(t):
    S=split(t);return {n:[m.examine(i,S)[0] for i in range(13)] for n,m in (('Cues',cues),('Relations',relations))}
def diff(a,b):
    x,y=grid(a),grid(b);return {n:[f"{i+1}:{p}->{q}" for i,(p,q) in enumerate(zip(x[n],y[n])) if p!=q] for n in x}
MEAN=[("all/some","All systems passed the test.","Some systems passed the test."),("must/may","The valve must close.","The valve may close."),
("necessary/sufficient","Oxygen is necessary for fire.","Oxygen is sufficient for fire."),("before/after","Aaron arrived before June.","Aaron arrived after June."),
("proves/suggests","The data proves the claim.","The data suggests the claim."),("causes/correlates","Smoking causes cancer.","Smoking correlates with cancer."),
("is/resembles","Grace is a force.","Grace resembles a force."),("only","Only Mary left.","Mary left."),("unless","The alarm sounds unless power fails.","The alarm sounds if power fails."),
("except","All samples except one passed.","All samples passed."),("never","The seal never leaks.","The seal leaks."),("not","The premise is not true.","The premise is true.")]
SAME=[("active/passive","The committee rejected the proposal because the data was incomplete.","The proposal was rejected by the committee because the data was incomplete."),
("because/since","The road is wet because it rained.","The road is wet, since it rained."),("therefore/so","It rained. Therefore the road is wet.","It rained. So the road is wet."),
("synonym","We assume the clock is accurate.","We take the clock to be accurate."),("contrapositive","If it rains, the road is wet.","If the road is not wet, it does not rain."),
("all/every","All samples passed.","Every sample passed."),("only if","The alarm sounds only if the door is open.","If the alarm sounds, then the door is open.")]
out['meaning_changed_but_reading']={n:{'before':a,'after':b,'label_changes':diff(a,b),'detected':any(diff(a,b).values())} for n,a,b in MEAN}
out['meaning_same_but_reading']={n:{'before':a,'after':b,'label_changes':diff(a,b),'invariant':not any(diff(a,b).values())} for n,a,b in SAME}
nonsense="We define blorp as the moving zorb. We claim every zorb is a blorp. Therefore the moon is evidence [1]. Because of data, however, an alternative rival predicts the same invariant drift. In conclusion it is possible."
out['nonsense']={'text':nonsense,**grid(nonsense)}
neg="We do not claim that anyone is guilty. No evidence was collected. It has not been observed."
out['negation']={'text':neg,**grid(neg)}
sound="Socrates is a man. Each man is mortal. Socrates is mortal."
out['valid_syllogism_no_markers']={'text':sound,**grid(sound)}
bad="Premise: every cat is a dog. Therefore every dog is a cat."
out['invalid_conversion']={'text':bad,**grid(bad)}
with tempfile.TemporaryDirectory() as t:
    db=Path(t)/'a.sqlite';e.setup(db);seen=[]
    import datetime
    def fake(p):
        with e.connect(db) as c: n=c.execute("select max(step) from readings where reader!='AI'").fetchone()[0]
        seen.append(dict(steps=[q['step'] for q in p['questions']],python_done_through=n,keys=sorted(p),leak=any(x in json.dumps({k:v for k,v in p.items() if k!='instructions'}) for x in ('Cues','Relations','explicit marker'))));
        time.sleep(.05)
        return dict(binding=p['binding'],rows=[dict(step=q['step'],paper='Unresolved',external='Unreviewed',duty='Argue here',quote='',reference='',reason='fake',need='x') for q in p['questions']])
    os.environ['DEEPSEEK_API_KEY']='unused'
    paper="All systems passed. Therefore the design is safe. However one was untested."
    for batch in (2,3):
        seen.clear();rid=e.start(db,'t',paper,'','live',batch,False,fake);out[f'stagger_batch{batch}']=list(seen)
    s=e.snapshot(db,rid);out['disagreements']=[dict(step=r['step'],split=r['split'],ai_differs=r['differences']) for r in s['rows']]
    try:
        e.rule(db,rid,1,'paper','AI',None,'','');out['ruling_without_reason']='accepted'
    except ValueError as x: out['ruling_without_reason']=str(x)
    e.rule(db,rid,1,'paper','AI',None,'Auditor','agree');e.rule(db,rid,1,'paper','Own','Partial','Auditor','changed mind')
    json.dump(e.snapshot(db,rid),open(A/'test_outputs/dual_review_export.json','w'),indent=1)
    out['rulings_append_only']=[(r['choice'],r['value']) for r in e.snapshot(db,rid)['rows'][0]['rulings']]
    out['reopened_db_persists']=len(e.snapshot(db,rid)['rows'][0]['readers'])
    # interrupted process
    rid2=e.uuid4().hex
    with e.connect(db) as c:
        c.execute("INSERT INTO runs(id,title,paper,sources,digest,mode,provider,batch) VALUES(?,?,?,?,?,?,?,?)",(rid2,'x',paper,'','d','live','m',2));c.execute("INSERT INTO jobs VALUES(?,1,2,'running',NULL)",(rid2,))
    e.setup(db);out['interrupted_job_after_restart']=e.snapshot(db,rid2)['jobs']
    def bogus(p): return dict(binding='wrong',rows=[])
    r3=e.start(db,'t',paper,'','live',2,False,bogus);out['bad_ai_response']=[j['error'] for j in e.snapshot(db,r3)['jobs']][:2]
    def quote(p): return dict(binding=p['binding'],rows=[dict(step=q['step'],paper='Resolved',external='Unreviewed',duty='Argue here',quote='INVENTED QUOTE',reference='',reason='r',need='x') for q in p['questions']])
    r4=e.start(db,'t',paper,'','live',2,False,quote);out['invented_quote']=[j['error'] for j in e.snapshot(db,r4)['jobs']][:2]
    os.environ.pop('DEEPSEEK_API_KEY')
    try:e.start(db,'t',paper,'','live',2);out['live_no_key']='started'
    except ValueError as x: out['live_no_key']=str(x)
    # two arguments in one paper
    two="We claim every cat is mortal because cats are animals.\n\nWe claim the bridge is unsafe because the beam cracked. However an objection remains."
    r5=e.start(db,'two',two,'','manual',2,False);sn=e.snapshot(db,r5);out['multi_argument']=dict(rows=len(sn['rows']),links=sn['links'],prop_quote=sn['rows'][3]['readers']['Cues']['quote'])
    tables=[r[0] for r in e.connect(db).execute("select name from sqlite_master where type='table'")];out['tables']=tables
import collections
spine=json.load(open(R/'apps/guided/spine.json'));tpl=json.load(open(R/'apps/guided/template.json'))
out['question_sets']=[dict(level=l['label'],spine=l['question'],review_tools=e.RUNGS[i][1],kimi_template=tpl['companion']['levels'][i]['questions']) for i,l in enumerate(spine['levels'])]
out['questions_identical_spine_vs_review_tools']=sum(q['spine']==q['review_tools'] for q in out['question_sets'])
out['label_match']=[l['label'].lower()==e.RUNGS[i][0].lower()==tpl['companion']['levels'][i]['level'].lower() for i,l in enumerate(spine['levels'])]
json.dump(out,open(A/'test_outputs/python_readers.json','w'),indent=1,ensure_ascii=False);print('ok')
