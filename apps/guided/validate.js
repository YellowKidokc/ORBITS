// Checks an imported report against schema.json. Covers the keywords that file uses.
function schemaErrors(value,rule,root,path='report'){
  if(rule.$ref)return schemaErrors(value,rule.$ref.slice(2).split('/').reduce((o,k)=>o[k],root),root,path)
  const kind=v=>v===null?'null':Array.isArray(v)?'array':Number.isInteger(v)?'integer':typeof v
  const got=kind(value),want=[rule.type??[]].flat()
  if(want.length&&!want.includes(got)&&!(got==='integer'&&want.includes('number')))return [path+' should be '+want.join(' or ')+', found '+got]
  if('const' in rule&&value!==rule.const)return [path+' should be '+rule.const]
  if(rule.enum&&!rule.enum.includes(value))return [path+' has an unknown value']
  if(typeof value==='number'&&value<rule.minimum)return [path+' is too small']
  if(typeof value==='number'&&value>rule.maximum)return [path+' is too large']
  const out=[]
  for(const part of rule.allOf||[])out.push(...schemaErrors(value,part,root,path))
  if(rule.anyOf&&!rule.anyOf.some(part=>!schemaErrors(value,part,root,path).length))out.push(path+' has an unsupported shape')
  if(got==='array'){
    if(value.length<rule.minItems||value.length>rule.maxItems)out.push(path+' has '+value.length+' entries')
    value.forEach((v,i)=>{const part=rule.prefixItems?.[i]??rule.items;if(part&&typeof part==='object')out.push(...schemaErrors(v,part,root,path+'['+(i+1)+']'))})
  }
  if(got==='object'){
    for(const k of rule.required||[])if(!(k in value))out.push(path+'.'+k+' is missing')
    for(const [k,v] of Object.entries(value)){
      if(rule.properties&&k in rule.properties)out.push(...schemaErrors(v,rule.properties[k],root,path+'.'+k))
      else if(rule.additionalProperties===false)out.push(path+'.'+k+' is not part of this format')
    }
  }
  return out
}
// Key order does not matter, so other programs can save the file unchanged.
const sortKeys=v=>Array.isArray(v)?v.map(sortKeys):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sortKeys(v[k])])):v
// The fingerprint is the last line of the Change log, so the file stays in Kimi's original format.
// It covers everything else in the report.
const SEAL='REPORT-FINGERPRINT'
const recordHash=companion=>digestText(JSON.stringify(sortKeys({...companion,change_log:companion.change_log.filter(x=>x.change_id!==SEAL)})))
const sealOf=companion=>companion.change_log.find(x=>x.change_id===SEAL)?.action.match(/[0-9a-f]{64}/)?.[0]
