// SHA-256 for pages opened from disk, where browsers withhold crypto.subtle.
async function digestText(text){
  const input=new TextEncoder().encode(text)
  const hex=bytes=>Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('')
  if(globalThis.crypto?.subtle)return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',input)))
  const primes=[]
  for(let n=2;primes.length<64;n++)if(primes.every(p=>n%p))primes.push(n)
  const bits=x=>(x-Math.floor(x))*2**32>>>0
  const k=primes.map(p=>bits(Math.cbrt(p))),h=primes.slice(0,8).map(p=>bits(Math.sqrt(p)))
  const data=new Uint8Array((input.length+72>>6)*64),view=new DataView(data.buffer)
  data.set(input);data[input.length]=128
  view.setUint32(data.length-8,Math.floor(input.length/2**29));view.setUint32(data.length-4,input.length*8>>>0)
  const r=(x,n)=>x>>>n|x<<32-n,w=new Uint32Array(64)
  for(let at=0;at<data.length;at+=64){
    for(let i=0;i<64;i++)w[i]=i<16?view.getUint32(at+i*4):w[i-16]+w[i-7]+(r(w[i-15],7)^r(w[i-15],18)^w[i-15]>>>3)+(r(w[i-2],17)^r(w[i-2],19)^w[i-2]>>>10)
    let [a,b,c,d,e,f,g,j]=h
    for(let i=0;i<64;i++){
      const x=j+(r(e,6)^r(e,11)^r(e,25))+(e&f^~e&g)+k[i]+w[i]>>>0,y=(r(a,2)^r(a,13)^r(a,22))+(a&b^a&c^b&c)>>>0
      j=g;g=f;f=e;e=d+x>>>0;d=c;c=b;b=a;a=x+y>>>0
    }
    ;[a,b,c,d,e,f,g,j].forEach((v,i)=>h[i]=h[i]+v>>>0)
  }
  const out=new DataView(new ArrayBuffer(32));h.forEach((v,i)=>out.setUint32(i*4,v))
  return hex(new Uint8Array(out.buffer))
}
