function dictionary(){
 const terms=config.terms;
 function lookup(){
   const q=$('term').value.toLowerCase().trim();
   const list=terms.filter(([w,c,_,src])=>[w,c,src].some(x=>x.toLowerCase().includes(q)));
   $('count').textContent=list.length+' of '+terms.length+' records · Multiple readings per word · Reference entries do not trigger stops.';
   $('entries').innerHTML=list.map(([w,c,question,src,kind])=>'<article><b>'+esc(w)+'</b> · '+esc(c)+'<br>'+esc(question)+'<br><small>'+esc(src)+' · '+esc(kind)+'</small></article>').join('');
 }
 $('term').oninput=lookup;
 $('dictionary').ontoggle=()=>{if($('dictionary').open)lookup()};
 if(hostedStarter){
   $('localLex').innerHTML=config.edition==='Full'?'<button id="removeLex">Return to starter lexicon</button>':'<label>Load Lexicon.json from this device<input id="loadLex" type="file" accept=".json"></label>';
   if($('removeLex'))$('removeLex').onclick=()=>{if(confirm('Switch editions? Export your review first.')){sessionStorage.removeItem('localTerms2');location.reload()}};
   else $('loadLex').onchange=async e=>{
    try{
     const file=e.target.files[0];if(!file)return;
     if(file.size>2000000)throw Error('Lexicon exceeds 2 MB.');
     const raw=await file.text();
     const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
     const hex=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
     if(hex!==config.lexDigest||!validTerms(JSON.parse(raw)))throw Error('Select Lexicon.json from this release.');
     if(confirm('Switch to Full for this tab? Export your current review first.')){sessionStorage.setItem('localTerms2',JSON.stringify({release:config.lexDigest,terms:JSON.parse(raw)}));location.reload()}
    }catch(err){warn(err.message)}
   };
 }
}
function wording(t,v){
 const [low,high,question]=config.force[t.number-1];
 return '<div id="wording"><h2>Epistemic force</h2><small>Wording to compare · '+esc(low)+' / '+esc(high)+'</small><p>'+esc(question)+'</p>'+
 '<label>1 · What is actually asserted? Include speaker and scope.<textarea id="assertion">'+esc(v.assertion)+'</textarea></label>'+
 '<label>Trigger · exact words as written, or [implicit]<input id="trigger" value="'+esc(v.trigger)+'"></label>'+
 select('mode','Are these the same kind of claim?',api.modes,v.mode)+
 '<div class="two" id="scale"></div>'+
 '<label>Justification · cite evidence, assumptions or the missing step<textarea id="evidence">'+esc(v.evidence)+'</textarea></label>'+
 '<b>4 · How do the two compare?</b><div id="variance"></div><label><input type="checkbox" id="approve"> I checked the comparison in context</label></div>';
}
function attachGrade(v){
 const inputs=()=>({mode:$('mode').value,asserted:$('asserted').value,justified:$('justified').value});
 const actions={'Overstatement':'Provide stronger justification or narrow the wording.','Understatement':'Check whether the author has understated what was established.','Different relationship':'Identify the bridge between the two claims.','Scope mismatch':'Align populations, assumptions and boundaries.','Incomparable':'Keep the two judgments separate.','Aligned':'Check the supporting passage. Alignment alone does not establish truth.'};
 function refresh(){
  const result=api.grade(inputs());
  $('variance').textContent=result?result+' · '+(actions[result]||'Explain why this rung does not apply.'):'Choose comparable levels only when one scale applies. Save a hold if unsure.';
  $('approve').checked=false;
 }
 function fields(saved){
  const mode=$('mode').value;
  $('scale').hidden=!mode||mode===api.modes.at(-1);
  $('scale').style.display=$('scale').hidden?'none':'';
  $('scale').innerHTML=['asserted','justified'].map((k,i)=>{
    const title=i?'3 · What does the evidence permit?':'2 · What force does the author use?';
    return mode===api.modes[0]?select(k,title,api.levels,saved[k]):'<label>'+title+'<input id="'+k+'" value="'+esc(saved[k])+'"></label>';
  }).join('');
  refresh()
 }
 fields(v);$('approve').checked=!!v.confirmed&&v.confirmed===api.grade(inputs());
 $('mode').onchange=()=>fields({});
 $('wording').oninput=e=>{if(e.target.id!=='approve')refresh()};
 return ()=>({...inputs(),assertion:$('assertion').value,trigger:$('trigger').value,evidence:$('evidence').value,confirmed:$('approve').checked?api.grade(inputs()):''})
}
function report(){
 const rows=[...s.args,s.joint].flatMap(a=>a.answers.flatMap((x,i)=>x.variance?[{lane:a.id,rung:label(a.tasks[i]),...x}]:[]));
 return '<section><details id="rows"><summary>Wording decisions · '+rows.length+' / '+13*(s.args.length+1)+'</summary>'+rows.map(r=>'<article><b>'+esc(r.lane+' · '+r.rung+' · '+r.variance)+'</b><br>'+esc(r.assertion)+'<br>'+esc(r.trigger)+' · '+esc(r.asserted)+' → '+esc(r.justified)+'<br>'+esc(r.evidence)+'<br>'+esc(r.reason)+'</article>').join('')+'</details></section>';
}
