// Saved answers are plain text. This shows their structure: headings, bullets, labels and quotations.
// It changes how the words look, never which words are there.
const inlineText=t=>esc(t).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/`([^`\n]+)`/g,'<code>$1</code>')
// An argument's number is set large wherever it appears: the base its reasoning stands on.
const bigId=id=>{const m=String(id).match(/^(ARG|CLAIM)\s*(\d[\w.-]*)$/);return m?`<span class="arg-no${m[2].length>2?' long':''}"><small>${m[1]}</small><b>${esc(m[2])}</b></span>`:''}
const headLine=t=>{const m=t.match(/^((?:ARG|CLAIM)\s*\d[\w.-]*) · (.+)$/);return m&&bigId(m[1])?`<h5 class="arg-head">${bigId(m[1])}<span>${m[2]===m[1]?'':inlineText(m[2])}</span></h5>`:`<h5>${inlineText(t)}</h5>`}
// Only labels the report itself writes are set as labels. An author's own words before a colon stay part of the sentence.
const LABEL=/^(Paper|In paper|Finding|Open|Survives|Tested as an axiom|Granted without showing it|Could a reader deny it|Remove it|Another route|Result|Decision|Wording against evidence|Assertion|Asserted as|Justified as|Evidence|Reading [AB]|Reason|Still needed|Reviewer|Origin|Question set|Argument under review|Stated authority|Also answered with|Run verdict|Combined review|Failed|Term|Two senses|Weakest step|Evidence for|Source|Objection|Claim|Falls with it|Supports|Does not support|Hits|Reply|If it lands|Would prove it wrong|Claimed within|Verdict|The paper does support):\s+(\S[\s\S]*)$/
const leadIn=t=>{const m=t.match(/^([A-Z][\p{L}’' -]{1,60}:)(\s+\S[\s\S]*)$/u);return m?`<strong>${esc(m[1])}</strong>${inlineText(m[2])}`:inlineText(t)}
function prose(value,fallback){
  const text=String(value??'').trim();if(!text)return shown('',fallback)
  const blocks=text.split(/\n\s*\n/).map(block=>{
    const lines=block.split('\n').filter(l=>l.trim()),out=[];let list=''
    const close=()=>{if(list){out.push('</'+list+'>');list=''}},open=tag=>{if(list!==tag){close();out.push('<'+tag+'>');list=tag}}
    const kinds=lines.map(raw=>{
      const line=raw.trim(),m=line.match(/^[-*•–]\s+([\s\S]+)$/),n=line.match(/^(\d{1,3})[.)]\s+([\s\S]+)$/),l=line.match(LABEL),h=line.match(/^#{1,4}\s+(.+)$/)
      const deep=Math.min(3,Math.floor((raw.length-raw.trimStart().length)/2))
      return h?{k:'head',t:h[1]}:m?{k:'li',t:m[1],deep}:n?{k:'num',n:n[1],t:n[2],deep}:l&&/^“/.test(l[2])?{k:'quote',l:l[1],t:l[2]}:l?{k:'label',l:l[1],t:l[2],deep}:{k:'text',t:line,deep}
    })
    if(kinds.length>1&&kinds[0].k==='text'&&kinds[0].t.length<110&&!/[.?!”:;,]$/.test(kinds[0].t))kinds[0].k='head'
    // Several separate statements read as bullets. One statement stays a sentence.
    const plain=kinds.filter(x=>x.k==='text').length
    for(const x of kinds){
      const pad=x.deep?` class="deep-${x.deep}"`:''
      if(x.k==='li'||(x.k==='text'&&plain>1)){open('ul');out.push(`<li${pad}>${leadIn(x.t)}</li>`)}
      else if(x.k==='num'){open('ol');out.push(`<li value="${x.n}"${pad}>${inlineText(x.t)}</li>`)}
      else if(x.k==='quote'){const q=`<blockquote><b>${esc(x.l)}</b> ${inlineText(x.t)}</blockquote>`;if(list&&out.at(-1).endsWith('</li>'))out[out.length-1]=out.at(-1).slice(0,-5)+q+'</li>';else{close();out.push(q)}}
      else{close();out.push(x.k==='head'?headLine(x.t):x.k==='label'?`<p class="labelled${x.deep?' deep-'+x.deep:''}"><b>${esc(x.l)}</b> ${inlineText(x.t)}</p>`:`<p>${leadIn(x.t)}</p>`)}
    }
    close();return {html:out.join(''),arg:kinds[0]?.k==='head'&&headLine(kinds[0].t).includes('arg-head')?out[0]:'',finding:kinds.find(x=>x.l==='Finding')?.t||'',open:kinds.some(x=>x.l==='Open')}
  })
  // Two or more arguments fold: number, title and finding stay in view, and the reasoning opens under them.
  const folds=blocks.filter(b=>b.arg).length>1,parts=[]
  for(const b of blocks){
    if(folds&&b.arg)parts.push({...b,html:b.html.slice(b.arg.length)})
    else if(folds&&parts.at(-1)?.arg&&!b.html.startsWith('<h5'))parts.at(-1).html+=b.html
    else parts.push({html:b.html})
  }
  return '<div class="prose">'+(folds?'<button type="button" class="btn small fold-all" aria-expanded="false">Open every argument</button>':'')+parts.map(b=>b.arg?`<details class="arg-fold"><summary>${b.arg}<span class="fold-state">${b.finding?`<b>${esc(b.finding)}</b>`:''}${b.open?'<small>has an open question</small>':''}</span></summary><div class="fold-body">${b.html}</div></details>`:`<div class="prose-block">${b.html}</div>`).join('')+'</div>'
}
document.addEventListener('click',e=>{
  const b=e.target.closest('.fold-all');if(!b)return
  const all=[...b.parentElement.querySelectorAll('.arg-fold')],open=all.some(d=>!d.open);all.forEach(d=>d.open=open);b.textContent=open?'Close every argument':'Open every argument';b.setAttribute('aria-expanded',open)
})
