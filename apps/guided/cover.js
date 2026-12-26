// The cover states the paper's own claim at full strength, what it stands on and what it has faced.
// Every word and number on it comes from the record. What is open is listed once, in Review.
const STANDS={Resolved:'Holds',Partial:'Holds in part',Conditional:'Holds on its conditions',Contested:'Contested',Unresolved:'Still open',Supported:'Supported',Broken:'Broken'}
const firstWords=(t,n)=>{t=String(t).replace(/\s+/g,' ').trim();if(t.length<=n)return t;const s=t.slice(0,n),at=Math.max(s.lastIndexOf('. '),s.lastIndexOf('? '));return at>n*.4?s.slice(0,at+1):clip(t,n)}
function leadClaim(){
  const {items}=readArguments(companion().arguments),own=items.filter(x=>!/^\(/.test(x.a.claim)),pool=own.some(x=>!/^CLAIM /.test(x.a.argument_id))?own.filter(x=>!/^CLAIM /.test(x.a.argument_id)):own
  if(!pool.length)return null
  // The lead is the author's conclusion that rests on the most and that nothing else is built on.
  const ups=(x,seen=new Set())=>{for(const g of x.grounds)for(const f of g.from)if(f!==x.a.argument_id&&!seen.has(f)){seen.add(f);const y=items.find(i=>i.a.argument_id===f);if(y)ups(y,seen)}return seen}
  const used=new Set(items.flatMap(x=>x.grounds.flatMap(g=>g.from.filter(f=>f!==x.a.argument_id)))),ends=pool.filter(x=>!used.has(x.a.argument_id))
  const lead=(ends.length?ends:pool).map(x=>[x,ups(x)]).sort((a,b)=>b[1].size-a[1].size)[0]
  const chain=[lead[0],...items.filter(x=>lead[1].has(x.a.argument_id))],axioms=new Map()
  for(const x of chain)for(const g of x.grounds)if(g.roles.some(r=>r==='axiom'||r==='foundation')&&g.text)axioms.set(sameText(g.text),g.text)
  return {a:lead[0].a,axioms:[...axioms.values()],count:pool.length,challenges:new Set(items.flatMap(x=>x.a.aspic.objection.split('\n').map(sameText).filter(Boolean))).size}
}
function orbitFigure(c){
  const spot=(r,i,n)=>{const t=-Math.PI/2+i*2*Math.PI/n;return [(200+r*Math.cos(t)).toFixed(1),(200+r*Math.sin(t)).toFixed(1)]}
  const done=c.levels.filter(l=>l.answer.trim()).length
  return `<svg class="cover-orbit" viewBox="0 0 400 400" role="img" aria-label="${done} of 13 levels answered">
    <circle class="ring" cx="200" cy="200" r="172"/><circle class="ring inner" cx="200" cy="200" r="104"/>
    ${c.levels.map((l,i)=>{const [x,y]=spot(172,i,13);return `<g class="${l.answer.trim()?'on':'off'}"><title>${esc(l.level)}</title><circle cx="${x}" cy="${y}" r="17"/><text x="${x}" y="${y}">${i+1}</text></g>`}).join('')}
    ${Object.entries(c.lenses).map(([name,v],i)=>{const [x,y]=spot(104,i,6);return `<g class="lens ${v.trim()?'on':'off'}"><title>${esc(name)}</title><circle cx="${x}" cy="${y}" r="20"/><text x="${x}" y="${y}">${'ORBITS'[i]}</text></g>`}).join('')}
    <text class="core" x="200" y="192">${done}</text><text class="core-label" x="200" y="224">of 13 levels</text></svg>`
}
function drawCover(){
  $('#cover')?.remove();const view=$('#view-overview'),hero=view.querySelector(':scope > .hero')
  hero.classList.toggle('quiet',!window.BLANK);if(window.BLANK)return
  const c=companion(),lead=leadClaim(),title=c.title||'Untitled ORBITS report',open=missingWarrants().length,position=c.review.position.trim()
  const said=lead&&(lead.a.toulmin.qualifier||lead.a.review_status.replace(/^AI reading:\s*/,'')).trim(),same=lead&&sameText(lead.a.claim)===sameText(title)
  const facts=[[lead?.count,lead?.count===1?'argument examined':'arguments examined'],[lead?.axioms.length,lead?.axioms.length===1?'axiom it stands on':'axioms it stands on'],[lead?.challenges,lead?.challenges===1?'challenge brought against it':'challenges brought against it'],[c.spans.length,c.spans.length===1?'passage matched word for word':'passages matched word for word']].filter(([n])=>n)
  view.insertAdjacentHTML('afterbegin',`<section class="cover" id="cover" aria-label="Cover">
    <p class="cover-top"><b>ORBITS</b><span>Six lenses. Thirteen levels. Every step shown.</span></p>
    <div class="cover-main"><div><h1 class="${title.length>70?'long':title.length>34?'mid':''}">${esc(title)}</h1>
      ${lead&&!same?`<p class="cover-label">The claim</p><p class="cover-claim ${lead.a.claim.length>150?'long':''}">${esc(lead.a.claim)}</p>`:''}
      ${STANDS[said]?`<p class="cover-stand"><span>${esc(STANDS[said])}</span></p>`:''}</div>${orbitFigure(c)}</div>
    ${lead?.axioms.length||position?`<div class="cover-two">${lead?.axioms.length?`<div><p class="cover-label">It stands on</p><ul>${lead.axioms.slice(0,3).map(x=>`<li>${esc(firstWords(x,170))}</li>`).join('')}${lead.axioms.length>3?`<li>and ${lead.axioms.length-3} more, all on the argument map</li>`:''}</ul></div>`:''}${position?`<div><p class="cover-label">The finding</p><p class="cover-reading">${inlineText(firstWords(position,300))}</p></div>`:''}</div>`:''}
    ${facts.length?`<dl class="cover-facts">${facts.map(([n,t])=>`<div><dt>${n}</dt><dd>${t}</dd></div>`).join('')}</dl>`:''}
    <div class="actions"><button class="btn primary" data-view="arguments">See the argument →</button><button class="btn" data-view="levels">Open the thirteen levels</button></div>
    <p class="cover-foot">${esc(firstWords(c.review.reviewer||'Reviewer not named.',140))}${open?` ${open} open ${open===1?'item is':'items are'} listed in the review.`:''}</p></section>`)
}
// Empty boxes are left out. Each gap is still named once, in the review.
function tidyReport(){
  const c=companion(),blank=!!window.BLANK,quiet=(el,yes)=>el?.classList.toggle('quiet',!blank&&!!yes)
  document.body.classList.toggle('filled',!blank);$('#order-title').closest('.section').id='order-section'
  const rows=[...$('#lens-rows').children],values=Object.values(c.lenses);rows.forEach((r,i)=>quiet(r,!values[i].trim()))
  quiet($('#lens-rows').closest('.section'),values.every(v=>!v.trim()));quiet($('#overview-open-section'),true)
  for(const id of ['#level-alerts','#argument-alerts'])quiet($(id),!c.levels.some(l=>l.recheck_status==='Paused'))
  document.querySelectorAll('#level-alerts .notice.error,#argument-alerts .notice.error').forEach(e=>quiet(e,true))
  const worded=c.levels.some(l=>l.wording.some(w=>w.original||w.proposed||w.reason))
  quiet($('#view-levels .section > .notice.warning'),!worded)
  c.levels.forEach(l=>{
    const card=document.getElementById(l.level_id),none=!l.answer.trim(),ways=l.top_down.trim()||l.bottom_up.trim()
    card.classList.toggle('unanswered',!blank&&none)
    quiet(card.querySelector('.direction-grid'),!ways);quiet(card.querySelector('.level-body > .kv-grid'),!l.record_ids.length&&!l.depends_on.length);quiet(card.querySelector('.blank-proposal'),true)
    quiet(card.querySelector('summary > .chip'),!c.recheck_queue.some(q=>q.level_id===l.level_id));quiet(card.querySelectorAll('.proposal-head .chip')[1],!l.bottom_up.trim())
  })
  const nobody=!c.people.length;document.querySelectorAll('.path-link[data-view=people],#view-people').forEach(e=>quiet(e,nobody))
  quiet($('#unsupported-list').closest('.section'),true);quiet($('#recheck-list').closest('.section'),!c.recheck_queue.length)
  quiet($('#decision-list'),!c.decision_history.length);quiet($('#decision-list').previousElementSibling,!c.decision_history.length)
  const r=c.review,given=[r.position,r.unknowns,r.next_test,r.reviewer,r.meaning,r.reflection,r.carry_line];[...$('#review-fields').children].forEach((e,i)=>quiet(e,!given[i].trim()))
  const h=$('#view-review h1');h.dataset.first??=h.textContent;h.textContent=!blank&&r.position.trim()?'Here is what stands.':h.dataset.first
}
