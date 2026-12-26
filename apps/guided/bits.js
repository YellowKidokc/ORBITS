const store={
  read(key){try{return JSON.parse(localStorage.getItem('orbits-'+key))}catch{return null}},
  write(key,value){try{localStorage.setItem('orbits-'+key,JSON.stringify(value));return true}catch{return false}}
}
// A bit changes what is asked or done at a level. The 13 levels and their order stay fixed.
const LEVEL_NAMES=spine.levels.map(l=>l.label)
function bitProblem(b){
  if(b?.schema!=='orbits.bit.v1')return 'Choose an ORBITS bit file.'
  for(const k of ['id','version','name'])if(typeof b[k]!=='string'||!b[k].trim())return 'The file has no '+k+'.'
  if(!Array.isArray(b.levels)||!b.levels.length)return 'The file has no levels.'
  let last=0
  for(const l of b.levels){
    if(!Number.isInteger(l?.order)||l.order<=last||l.order>13)return 'Levels must stay in order from 1 to 13.'
    last=l.order
    if(l.label!==LEVEL_NAMES[l.order-1])return 'Level '+l.order+' must stay named '+LEVEL_NAMES[l.order-1]+'.'
    if(!Array.isArray(l.questions)||!l.questions.length||l.questions.some(q=>typeof q!=='string'||!q.trim()))return l.label+' needs at least one question.'
  }
  if(b.kind==='questions')return b.levels.length===13?'':'A question set needs all 13 levels.'
  if(b.kind!=='method'||b.method!=='words')return 'This page cannot run that kind of bit.'
  return Array.isArray(b.terms)&&b.terms.length&&b.terms.every(t=>typeof t?.group==='string'&&typeof t.question==='string'&&Array.isArray(t.words)&&t.words.length&&t.words.every(w=>typeof w==='string'&&w.trim()))?'':'A word method needs groups of words, each with a question.'
}
const bitDigest=b=>digestText(JSON.stringify(sortKeys(Object.fromEntries(['id','version','kind','levels','method','terms'].filter(k=>k in b).map(k=>[k,b[k]])))))
const defaultBit=BITS[0]
const extraBits=(store.read('bits-v1')||[]).filter(b=>!bitProblem(b)&&typeof b.digest==='string')
const allBits=()=>[...BITS,...extraBits]
const questionsOf=b=>b.levels.map(l=>l.questions.join('\n'))
async function addBit(data){
  const problem=bitProblem(data)
  if(problem)throw Error(problem)
  const bit={...JSON.parse(JSON.stringify(data)),digest:await bitDigest(data)}
  const twin=allBits().find(b=>b.id===bit.id&&b.version===bit.version)
  if(twin?.digest===bit.digest)return twin
  if(twin)throw Error('A different '+twin.name+' version '+twin.version+' is already loaded. Raise the version in the file.')
  extraBits.push(bit);store.write('bits-v1',extraBits)
  return bit
}
