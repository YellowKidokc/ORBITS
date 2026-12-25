const icons={
 plus:'M12 5v14M5 12h14',folder:'M3 18V6h7l2 2h9v3M3 18l3-7h16l-3 8H3z',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 upload:'M12 15V3M7 8l5-5 5 5M4 15v5h16v-5',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 8l-3 5-5 3 3-5z',
 file:'M5 3h9l5 5v13H5zM14 3v6h5M9 12h6M9 16h6',
 arrow:'M4 12h16m-6-6 6 6-6 6',
 mark:'M3 17h8m-6-4 10-10 5 5-10 10zM4 21h16',
 split:'M3 5h18M3 9h12M3 15h18M3 19h12',
 play:'M7 4v16l13-8z',clear:'M5 5l14 14M5 19 19 5',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2'
};
const svg=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
function decorate(root){root.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',svg(el.dataset.icon)))}
decorate(document);
const lenses=[
 ['Operator','What acts, and by what rule?'],['Readout','What can be observed or reported?'],['Boundary','What limits the claim?'],
 ['Invariant','What stays the same through a change?'],['Transition','How does one state lead to another?'],['State','What is present and carried forward?']
];
document.getElementById('lenses').innerHTML=lenses.map(([n,q])=>'<p><b>'+n+'</b> · '+q+'</p>').join('');
function closeDrawers(){
 for(const d of document.querySelectorAll('nav details'))d.open=false;
 window.scrollTo(0,0)
}
document.getElementById('workspace').onclick=document.getElementById('return').onclick=closeDrawers;
for(const d of document.querySelectorAll('nav details'))d.addEventListener('toggle',()=>{
 if(d.open)for(const other of document.querySelectorAll('nav details'))if(other!==d)other.open=false;
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeDrawers()});
function orbit(){
 const disk=document.getElementById('orbit');
 disk.innerHTML='<div class="rings"></div><span class="core" aria-live="polite"><strong>6</strong> Lenses</span>'+
 lenses.map(([n,q],i)=>'<button type="button" aria-label="'+n+' · '+q+'" aria-pressed="false" style="--x:'+Math.round(50+50*Math.sin(i*Math.PI/3))+'%;--y:'+Math.round(50-50*Math.cos(i*Math.PI/3))+'%">'+n[0]+'</button>').join('');
 const core=disk.querySelector('.core');
 disk.querySelectorAll('button').forEach((el,i)=>{
 el.onclick=()=>{
 const reset=el.getAttribute('aria-pressed')==='true';
 disk.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===el&&!reset)));
 core.innerHTML=reset?'<strong>6</strong> Lenses':'<b>'+lenses[i][0]+'</b>'+lenses[i][1];
 }});
}
function finding(x){
 const fields={assertion:'Claim',trigger:'Wording',a:'Reading A',effectA:'Effect A',b:'Reading B',effectB:'Effect B',mode:'Comparison',asserted:'Asserted',justified:'Justified',variance:'Variance',evidence:'Evidence',reason:'Reason'};
 return '<dl>'+Object.entries(fields).filter(([k])=>x[k]).map(([k,title])=>'<dt>'+title+'</dt><dd>'+esc(x[k])+'</dd>').join('')+'</dl>';
}
function eventRows(events){
 return events.map(e=>'<article class="event"><small>'+esc(e.lane)+' · '+esc(e.action)+' · '+esc(new Date(e.at).toLocaleString())+'</small>'+finding(e.data)+'</article>').join('')||'<p>No decisions recorded yet.</p>'
}
