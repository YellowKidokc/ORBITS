(()=>{
'use strict';
const {registry,senses,concepts}=window.wordCatalog;
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const terms=new Map(), rules=[], cache=new WeakMap();
const norm=x=>x.toLowerCase().replace(/\s+/g,' ').trim();
const rx=s=>new RegExp(s.replaceAll('\\w','[\\p{L}\\p{N}_]'),'giu');
for(const [id,s] of Object.entries(senses)){
 for(const t of Object.keys(s.terms)){
  const key=norm(t);if(!terms.has(key))terms.set(key,new Set());
  terms.get(key).add(id);
 }
 rules.push({id,re:rx(s.pattern),exclude:s.exclude&&new RegExp(s.exclude,'iu')});
}
const exact=[...terms.keys()].map(key=>({key,re:new RegExp('(?<![\\p{L}\\p{N}_])'+key.split(' ').map(word=>Array.from(word,c=>'\\u{'+c.codePointAt(0).toString(16)+'}').join('')).join('\\s+')+'(?![\\p{L}\\p{N}_])','giu')}));
function scan(doc){
 const text=doc.text;
 if(cache.get(doc)?.text===text)return cache.get(doc);
 const tokens=[],symbols=[],byTerm=new Map();
 let offset=0,chars=0,line=0;
 for(const row of text.split('\n')){
  line++;let w=0,last=0;
  for(const m of row.matchAll(/\\/g))symbols.push({offset:offset+m.index,line});
  for(const m of row.matchAll(/[\p{L}\p{N}_'’]+/gu)){
   chars+=Array.from(row.slice(last,m.index)).length;
   const length=Array.from(m[0]).length;
   const x={i:tokens.length,line,w:++w,heading:row.startsWith('#'),start:offset+m.index,end:offset+m.index+m[0].length,first:chars+1,last:chars+length,word:m[0],ids:new Set(),matches:new Set()};
   tokens.push(x);chars+=length;last=m.index+m[0].length;
  }
  chars+=Array.from(row.slice(last)).length+1;offset+=row.length+1;
 }
 const hidden=[...text.matchAll(/\[\[[^\]\n|]+\||^\s*(?:field|witnesses)\s*:/gim)];
 for(const {id,re,exclude,key:term} of [...rules,...exact]){
  let j=0,h=0;
  for(const m of text.matchAll(re)){
   const a=m.index,b=a+m[0].length,key=term||norm(m[0]);
   while(h<hidden.length&&hidden[h].index+hidden[h][0].length<=a)h++;
   if(hidden[h]?.index<=a||exclude?.test(m[0]))continue;
   while(j<tokens.length&&tokens[j].end<=a)j++;
   const ids=id?[id]:terms.get(key)||[];
   for(let k=j;k<tokens.length&&tokens[k].start<b;k++){
    const x=tokens[k];for(const v of ids)x.ids.add(v);
    x.matches.add(key);
    if(!id&&k===j){if(!byTerm.has(key))byTerm.set(key,new Set());byTerm.get(key).add(x.i)}
   }
  }
 }
 const result={tokens,text,byTerm,symbols};cache.set(doc,result);return result;
}
const addr=x=>(x.heading?'Heading ':'')+'L'+x.line+' · W'+x.w;
function history(d,x){
 return (Array.isArray(d.wordReviews)?d.wordReviews:[]).filter(r=>r?.hash===d.identity.contentHash&&r.version===d.identity.version&&r.first===x.first&&r.last===x.last&&r.word===x.word&&r.doc===d.identity.id);
}
const current=(d,x)=>history(d,x).at(-1);
const label=(d,x)=>current(d,x)?.reading||'Unreviewed';
let dialog,pending;
function mount(doc,docs,select){
 const source=document.querySelector('#reader-panel .source-text');
 if(!source)return;
 const {tokens}=scan(doc);
 const toolbar=document.createElement('div');toolbar.className='wm-bar';
 source.before(toolbar);
 function refresh(){
 toolbar.innerHTML='<button class="btn" id="wm-open">Word map</button> <button class="btn btn-quiet" id="wm-all">Browse '+terms.size+' terms</button> <button class="btn btn-quiet" id="wm-export">Export map</button><p>'+tokens.length+' words · '+tokens.filter(x=>x.ids.size).length+' with candidates · '+tokens.filter(x=>x.ids.size>1).length+' with several · '+tokens.filter(x=>current(doc,x)).length+' reviewed</p>';
 toolbar.querySelector('#wm-export').onclick=()=>{
 const sources=docs.map(d=>({id:d.identity.id,version:d.identity.version,sha256:d.identity.contentHash,locked:d.locked,symbols:scan(d).symbols.map(s=>({line:s.line,character:Array.from(d.text.slice(0,s.offset)).length+1,term:'\\',candidates:[...terms.get('\\')]})),words:scan(d).tokens.map(({word,line,w,first,last,heading,ids,matches,...rest})=>({word,line,w,first,last,heading,candidates:[...ids],matches:[...matches],reviews:history(d,{word,first,last})}))}));
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify({schema:'orbits.word-map.v1',coordinates:'1-based inclusive Unicode code points, per source',registry,sources})],{type:'application/json'}));
 a.download='orbits-word-map.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
 toolbar.querySelector('#wm-open').onclick=()=>open(tokens.find(x=>x.ids.size)||tokens[0]);
 toolbar.querySelector('#wm-all').onclick=()=>open(null);
 }
 refresh();
 // Retain the existing mark wrappers and the exact text, including newlines.
 if(source.textContent===doc.text){
 const walker=document.createTreeWalker(source,NodeFilter.SHOW_TEXT),nodes=[];
 while(walker.nextNode())nodes.push(walker.currentNode);
 let base=0,j=0;
 for(const n of nodes){
  const end=base+n.length,frag=document.createDocumentFragment();let pos=base;
  while(j<tokens.length&&tokens[j].start<end){
   const x=tokens[j++];frag.append(doc.text.slice(pos,x.start));
   const b=document.createElement('button');b.className='wm-token'+(x.ids.size?' wm-hit':'');b.dataset.token=x.i;b.textContent=x.word;
   b.title=addr(x)+' · '+x.ids.size+' candidates';frag.append(b);pos=x.end;
  }
  frag.append(doc.text.slice(pos,end));n.replaceWith(frag);base=end;
 }
 source.onclick=e=>{const b=e.target.closest('[data-token]');if(b)open(tokens[+b.dataset.token])};
 }
 function open(x){
  if(!dialog){dialog=document.createElement('dialog');dialog.className='wm';document.body.append(dialog)}
  dialog.innerHTML='<div class="dialog-head"><h2>Word map</h2><button class="btn" id="wm-close">Close</button></div><div class="dialog-body"><div class="wm-tools"><input class="input" id="wm-q" aria-label="Find a term" placeholder="Search words, phrases or senses"><select class="input" id="wm-mode"><option>Source</option><option>Unmapped</option><option>Several senses</option><option>Reviewed</option><option>Catalog</option></select></div><div class="wm-grid"><div id="wm-list"></div><div id="wm-info"></div></div></div>';
  const $=s=>dialog.querySelector(s),input=$('#wm-q'),mode=$('#wm-mode'),info=$('#wm-info'),list=$('#wm-list');
  $('#wm-close').onclick=()=>dialog.close();
  mode.selectedIndex=x?0:4;
  function go(d,t){
   if(d===doc){detail(t);return}
   pending=t.i;dialog.close();select(d.identity.id);
  }
  function context(d,t){
   const s=d.text;return esc(s.slice(Math.max(0,t.start-58),t.start))+'<strong>'+esc(t.word)+'</strong>'+esc(s.slice(t.end,t.end+58));
  }
  function candidates(ids){
   return [...ids].map(id=>{
    const s=senses[id],lens=concepts[s.lens.split('/').pop()]?.name||s.lens;
    return '<details><summary>'+esc(lens)+' · '+esc(s.name)+'</summary><p>'+esc(s.question)+'</p><small>'+esc(id)+'</small></details>';
   }).join('')||'<p>No registered reading. Keep open or propose one.</p>';
  }
  function render(){
   const q=norm(input.value),m=mode.selectedIndex,cat=m===4;
   const items=cat?[...terms.keys()].sort().filter(k=>k.includes(q)||[...terms.get(k)].some(id=>norm(senses[id].name).includes(q))):tokens.filter(t=>(!m||(m===1&&!t.ids.size)||(m===2&&t.ids.size>1)||(m===3&&current(doc,t)))&&(!q||norm(t.word).includes(q)||[...t.matches].some(v=>v.includes(q))||[...t.ids].some(id=>norm(senses[id].name).includes(q))));
   list.innerHTML='<p>'+items.length+' results</p>';let n=0;
   function more(){
    for(const v of items.slice(n,n+100)){
     const b=document.createElement('button');
     b.textContent=cat?v+' · '+terms.get(v).size:addr(v)+'  '+v.word+' · '+v.ids.size;
     b.onclick=()=>cat?catalog(v):detail(v);list.append(b);
    }
    n+=100;if(n<items.length){const next=document.createElement('button');next.textContent='Show more';next.onclick=()=>{next.remove();more()};list.append(next)}
   }
   more();list.scrollTop=0;
  }
  function catalog(key){
   info.innerHTML='<h2>'+esc(key)+'</h2><p>Registry '+esc(registry.version)+' · candidate senses</p>'+candidates(terms.get(key))+'<h3>Exact phrase locations</h3>';
   let count=0;
   for(const d of docs){
    const a=scan(d);
    if(key==='\\')for(const s of a.symbols){
     const el=document.createElement('p');el.textContent=d.title+' · L'+s.line+' · character '+(Array.from(d.text.slice(0,s.offset)).length+1);info.append(el);count++;
    }
    for(const i of a.byTerm.get(key)||[]){
      const t=a.tokens[i],b=document.createElement('button');b.className='wm-use';b.textContent=d.title+' · '+addr(t);b.onclick=()=>go(d,t);info.append(b);count++;

    }
   }
   if(!count)info.insertAdjacentHTML('beforeend','<p>No matching source word in this session.</p>');
   info.scrollTop=0;
  }
  function detail(t){
   if(!t)return;
   const previous=history(doc,t),active=previous.at(-1);
   info.innerHTML='<small>'+esc(doc.identity.id)+' · v'+esc(doc.identity.version)+' · '+addr(t)+' · characters '+t.first+'–'+t.last+'</small><h2>'+esc(t.word)+'</h2><p>'+context(doc,t)+'</p><h3>Candidate readings · '+t.ids.size+'</h3><p>'+esc([...t.matches].join(' / '))+'</p>'+candidates(t.ids)+
   '<h3>Record this use</h3><form id="wm-edit"><label>Reading<select class="input" name="choice"><option value="">Unresolved</option>'+[...t.ids].map(id=>'<option value="'+esc(id)+'">'+esc(senses[id].name)+'</option>').join('')+'<option value="custom">Propose another meaning</option></select></label><input class="input" name="custom" placeholder="Proposed meaning" aria-label="Proposed meaning" hidden><label>Frame or domain<input class="input" name="frame" placeholder="e.g. moral agency"></label><label>Use in this passage<select class="input" name="relation"><option>Unspecified</option><option>Literal</option><option>Metaphor</option><option>Analogy</option><option>Homology</option><option>Invariant</option><option>Grammar</option><option>Functorial mapping</option><option>Isomorphism</option><option>Equation identity</option><option>Claimed identity</option></select></label><label>Impact<select class="input" name="impact"><option>Needs review</option><option>Equivalent wording</option><option>Meaning changed</option><option>Scope changed</option><option>Unresolved</option></select></label><details><summary>Affected fields · Definition always linked</summary>'+window.argumentReport.names.map((n,i)=>'<label><input type="checkbox" name="affected" value="'+i+'" '+(i===2?'checked disabled':'')+'>'+esc(n)+'</label>').join('')+'</details><label>Reason for this reading or revision<input class="input" name="reason" required></label><button class="btn" type="submit">Save review</button></form><p>Session only · use Export to keep the history. No automatic verdict.</p><h3>Revision history</h3>'+
   (previous.map((r,i)=>'<p>'+esc(r.at)+' · '+esc(i?previous[i-1].reading+' → ':'')+esc(r.reading)+' · '+esc(r.frame)+' · '+esc(r.relation)+'<br>'+esc(r.reason)+'</p>').join('')||'<p>Unreviewed</p>')+
   '<h3>Compare occurrences</h3><select class="input" id="wm-scope" aria-label="Compare occurrences"><option>Same spelling</option><option>Shared candidate sense</option></select><div id="wm-uses"></div>';
   const form=$('#wm-edit'),fields=form.elements;
   fields.choice.onchange=()=>{fields.custom.hidden=fields.choice.value!=='custom';fields.custom.required=!fields.custom.hidden};
   if(active){
    fields.impact.value=active.impact||'Needs review';for(const box of form.querySelectorAll('[name=affected]'))box.checked=+box.value===2||active.fields?.includes(+box.value);fields.relation.value=active.relation||'Unspecified';fields.frame.value=active.frame||'';
    fields.choice.value=t.ids.has(active.sense)?active.sense:active.reading==='Unresolved'?'':'custom';
    fields.choice.onchange();if(!fields.custom.hidden)fields.custom.value=active.reading;
   }
   if(!doc.locked||!doc.identity.contentHash)form.innerHTML='<p>Source lock required.</p>';
   form.onsubmit=e=>{
    e.preventDefault();if(!doc.locked)return;
    const id=fields.choice.value,reading=id==='custom'?fields.custom.value.trim():senses[id]?.name||'Unresolved';
    if(!reading||!fields.reason.value.trim())return;
    if(!Array.isArray(doc.wordReviews))doc.wordReviews=[];
    doc.wordReviews.push({fields:[...form.querySelectorAll('[name=affected]:checked')].map(b=>+b.value),impact:fields.impact.value,doc:doc.identity.id,version:doc.identity.version,hash:doc.identity.contentHash,first:t.first,last:t.last,line:t.line,w:t.w,heading:t.heading,word:t.word,sense:id==='custom'?null:id||null,reading,relation:fields.relation.value,frame:fields.frame.value.trim(),reason:fields.reason.value.trim(),at:new Date().toISOString(),catalog:registry.sha256,status:'proposed'});
    refresh();render();detail(t);
   };
   function uses(){
    const box=$('#wm-uses');box.replaceChildren();let found=0;
    for(const d of docs)for(const u of scan(d).tokens){
     if(d===doc&&u===t)continue;
     if($('#wm-scope').selectedIndex?![...t.ids].some(id=>u.ids.has(id)):norm(t.word)!==norm(u.word))continue;
     const r=current(d,u);
     const delta=!active||!r||[r.reading,active.reading].includes('Unresolved')?'Needs review':r.reading!==active.reading||r.sense!==active.sense?'Different reading':r.frame!==active.frame?'Different frame':r.relation!==active.relation?'Different use':'Same reading';
     const b=document.createElement('button');b.className='wm-use';b.innerHTML='<small>'+esc(d.title)+' · '+addr(u)+' · '+delta+'</small><br>'+context(d,u)+'<br>'+esc(label(d,u))+' · '+esc(r?.frame)+' · '+esc(r?.relation);b.onclick=()=>go(d,u);box.append(b);found++;
    }
    if(!found)box.textContent='No other matching occurrence in loaded sources.';
   }
   $('#wm-scope').onchange=uses;uses();info.scrollTop=0;
  }
  input.oninput=render;mode.onchange=render;render();
  if(x)detail(x);else info.innerHTML='<h2>ORBITS vocabulary</h2><p>Select a term to inspect its proposed lenses and find it in loaded sources. Multiple mappings stay visible.</p>';
  dialog.showModal();
 }
 if(pending!=null){const target=tokens[pending];pending=null;open(target)}
}
window.wordMap={mount,scan};
})();

