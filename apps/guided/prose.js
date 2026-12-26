// Saved answers are plain text. This shows their structure: headings, bullets, labels and quotations.
// It changes how the words look, never which words are there.
const inlineText=t=>esc(t).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/`([^`\n]+)`/g,'<code>$1</code>')
// An argument's number is set large wherever it appears: the base its reasoning stands on.
const bigId=id=>{const m=String(id).match(/^(ARG|CLAIM)\s*(\d[\w.-]*)$/);return m?`<span class="arg-no${m[2].length>2?' long':''}"><small>${m[1]}</small><b>${esc(m[2])}</b></span>`:''}
const headLine=t=>{const m=t.match(/^((?:ARG|CLAIM)\s*\d[\w.-]*) · (.+)$/);return m&&bigId(m[1])?`<h5 class="arg-head">${bigId(m[1])}<span>${m[2]===m[1]?'':inlineText(m[2])}</span></h5>`:`<h5>${inlineText(t)}</h5>`}
const LABEL=/^([A-Z][\p{L}’' -]{1,38}):\s+(\S[\s\S]*)$/u
function prose(value,fallback){
  const text=String(value??'').trim();if(!text)return shown('',fallback)
  return '<div class="prose">'+text.split(/\n\s*\n/).map(block=>{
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
      if(x.k==='li'||(x.k==='text'&&plain>1)){open('ul');out.push(`<li${pad}>${inlineText(x.t)}</li>`)}
      else if(x.k==='num'){open('ol');out.push(`<li value="${x.n}"${pad}>${inlineText(x.t)}</li>`)}
      else if(x.k==='quote'){const q=`<blockquote><b>${esc(x.l)}</b> ${inlineText(x.t)}</blockquote>`;if(list&&out.at(-1).endsWith('</li>'))out[out.length-1]=out.at(-1).slice(0,-5)+q+'</li>';else{close();out.push(q)}}
      else{close();out.push(x.k==='head'?headLine(x.t):x.k==='label'?`<p class="labelled${x.deep?' deep-'+x.deep:''}"><b>${esc(x.l)}</b> ${inlineText(x.t)}</p>`:`<p>${inlineText(x.t)}</p>`)}
    }
    close();return '<div class="prose-block">'+out.join('')+'</div>'
  }).join('')+'</div>'
}
