import reg from './starter/registry.json' with {type:"json"};
import data from './starter/corpus.json' with {type:"json"};
export default {
 async fetch(request,env){
  if(!env.ORBITS_TOKEN || request.headers.get("Authorization")!=="Bearer "+env.ORBITS_TOKEN)
    return new Response("Unauthorized",{status:401});
  if(request.method!=="GET")return new Response(null,{status:405});
  const url=new URL(request.url), q=(url.searchParams.get('q')||'').toLowerCase();
  const out={'/operators':reg.registry.filter(r=>(r.term+' '+r.category).toLowerCase().includes(q)),'/stats':data.stats,'/invariants':{groups:data.groups,logic:data.logic,standards:data.standards},
   '/arguments':data.documents.filter(a=>[a.id,a.group,(a.topic||'').replaceAll('_',' '),...Object.values(a.units)].join(' ').toLowerCase().includes(q))};
  if(!Object.hasOwn(out,url.pathname))return new Response(null,{status:404});
  return Response.json({credit:data.credit,result:out[url.pathname]});
 }
}
