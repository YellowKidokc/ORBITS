"""Run step1 -> stubbed step2 -> step3 and feed the record to variants. No network. Also atlas/why/bridge probes."""
import sys,json,subprocess,tempfile,shutil,os
from pathlib import Path
A=Path(__file__).resolve().parents[2];R=A.parent;sys.dont_write_bytecode=True;os.environ['PYTHONDONTWRITEBYTECODE']='1'
o={}
with tempfile.TemporaryDirectory() as t:
    t=Path(t);(t/'p.md').write_text("# T\n\n## Q01\n\nAll samples passed the check [1]. Therefore the design is safe. However one sample was never tested.\n",encoding='utf8')
    r=lambda *a:subprocess.run([sys.executable,*map(str,a)],cwd=t,capture_output=True,text=True)
    x=r(R/'pipeline/step1_anchor.py','p.md','P1');o['step1']=[x.returncode,x.stdout[-300:],x.stderr[-300:]]
    an=json.loads((t/'out/P1_anchors.json').read_text());ids=[s['id'] for s in an['spans']];sec=an['spans'][0]['section']
    (t/'out/P1_deepseek.json').write_text(json.dumps({sec:dict(source_sha256=an['reference_points']['sha256'],rows=[dict(id=i,domain=['Logic'],question=['Relation'],function='Assert',evaluation_applies=[],key_words=[]) for i in ids],
      cases=[dict(id='C01',claim='The design is safe',claim_sentences=[ids[1]],support=[dict(role='Direct',label='samples',sentences=[ids[0]],kind='evidence')],tests=[dict(label='untested',sentences=[ids[2]],kind='limit',effect='limits')]),dict(id='C02',claim='Samples passed',claim_sentences=[ids[0]],support=[],tests=[])],
      connections=[{'from':'C02','to':'C01','type':'Supports','why':'x'},{'from':'C01','to':'C02','type':'Supports','why':'loop'}],grades=[dict(case='C01',support_index=0,source_type='Academic',cost='yes',outsider='yes',durable='yes',checkable='yes',independence_key='k')],modes={},done=True)}))
    x=r(R/'pipeline/step2_deepseek.py','P1');o['step2_cached_no_key']=[x.returncode,x.stdout[-200:],x.stderr[-300:]]
    x=r(R/'pipeline/step3_board.py','P1');o['step3']=[x.returncode,x.stdout[-500:],x.stderr[-300:]];o['out_files']=sorted(p.name for p in (t/'out').iterdir())
    rec=next((t/'out').glob('*.orbits.json'),None)
    if rec:
        d=json.loads(rec.read_text());shutil.copy(rec,A/'test_outputs/pipeline_record.json');o['record']=dict(schema=d['schema'],cases=[(c['id'],c.get('standing')) for c in d['cases']],links=d['links'],loops=[k for k in d if 'loop' in k or 'cycle' in k])
        sys.path.insert(0,str(R/'apps/variants'));import variants
        f=t/'in';f.mkdir();shutil.copy(rec,f/'rec.json')
        for n in('loops_review','dual_review_export'): shutil.copy(A/f'test_outputs/{n}.json',f)
        for n in('report_spine_self','report_sim'): shutil.copy(A/f'test_inputs/{n}.json',f)
        l=variants.load(f);o['variants_load']=dict(models=[(m['name'],len(m['nodes']),len(m['edges']),m['cycles']) for m in l['models']],notices=l['notices'])
sys.path.insert(0,str(R/'pipeline'));import atlas_review as ar
o['why_god_as_answer']=ar.why(dict(level='grounding',license='metaphysical ground',reason='God',question='why',non_circular_reviewed=True))
o['why_god_is_as_answer']=ar.why(dict(level='grounding',license='metaphysical ground',reason='God Is',question='why',non_circular_reviewed=True))
o['isomorphism_with_word_receipts']=ar.bridge(dict(level='Isomorphism',inverse='yes',tests={k:dict(passed=True,receipt='x') for k in(*ar.TESTS,'bijection and inverse')}))
o['blind_leak_paraphrase']=bool(ar.packet(dict(observations=['The Logos grounds all order'],independent=True,forbidden=['God Is'])))
c=lambda **k:dict(observations=['a','b'],independent=True,pool_complete=True,candidates=[dict(id='1',family='f',covers=[1,2],basis='x')],**k)
o['reconstruct_one_candidate_pool']=ar.reconstruct(c())
json.dump(o,open(A/'test_outputs/pipeline_audit.json','w'),indent=1,ensure_ascii=False);print(json.dumps(o,indent=1,ensure_ascii=False)[:6000])
