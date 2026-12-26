import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const dir='tools/ai/outputs/r17.5/'
const read=f=>JSON.parse(readFileSync(dir+f))
const save=(f,v)=>writeFileSync(dir+f,JSON.stringify(v))
const inputs=read('input.json')
const ref=new Map(read('../r15.5/replay.json').results.map(r=>[r.sha256,r.top20]))
const server=await createServer({server:{host:'127.0.0.1',port:5199,watch:null}})
await server.listen()
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 page.on('pageerror',e=>console.log(e.message))
 await page.goto(server.resolvedUrls.local[0]+'research/identify')
 await page.evaluate(async()=>{
   const {photoTensor,officialPreprocess}=await import('/src/modules/identification/preprocess.ts')
   const {createEncoder}=await import('/src/infrastructure/onnx.ts')
   const {classify,officialData}=await import('/src/modules/identification/official.ts')
   const {localTree,frozenPins}=await import('/src/infrastructure/useTree.ts')
   const {sha256,revision,hashes}=await import('/src/infrastructure/release.ts')
   const {vector}=await import('/src/infrastructure/research.ts')
   const {loadP9,prepareTexts,shortlistFeatures}=await import('/src/infrastructure/p9.ts')
   const {decide,scoreTexts,promptsFor}=await import('/src/modules/identification/finalSelection.ts')
   const {compareP9}=await import('/src/modules/identification/p9.ts')
   const lib=await loadP9()
   async function pinned(path,h){
    const bytes=await (await fetch(path)).arrayBuffer()
    if(await sha256(bytes)!==h)throw Error(path)
    return bytes
   }
   const pack=JSON.parse(new TextDecoder().decode(await pinned('/_research/tree/baseline.json',frozenPins.mapping)))
   const rows=pack.rows.filter(r=>r.policy==='verifiedRecorded')
   const matrix=await pinned('/_research/tree/baseline.f32',frozenPins.embeddings)
   const birds=(await (await fetch('/local-ai/birds.json')).json()).species
   const data=officialData(pack,matrix,birds,revision)
   const all=new Map(birds.map(b=>[b.id,b]))
   let encoder
   window.encode=async b64=>{
     encoder??=await createEncoder(new Uint8Array(await pinned('/local-ai/encoder.onnx',hashes['encoder.onnx'])),'wasm')
     const blob=new Blob([Uint8Array.from(atob(b64),x=>x.charCodeAt(0))])
     const v=await encoder.encode(await photoTensor(blob,undefined,officialPreprocess))
     return btoa(String.fromCharCode(...new Uint8Array(v.slice().buffer)))
   }
   const rank=img=>{
    const sorted=classify(img,data).species
    const ui=localTree(rows,new Map(sorted.map(r=>[r.id,r.score])),all,pack.scale).species.rows
    if(ui.length!==625||ui.some((r,i)=>r.id!==sorted[i].id||r.cosine!==sorted[i].score))throw Error('rank parity')
    return ui
   }
   window.rank=q=>rank(vector(q)).map(x=>[x.id,x.cosine])
   const texts=id=>promptsFor(lib.native[id].prompt,lib.profiles.get(id))
   window.prompts=ids=>ids.map(id=>({id,profile:lib.features.get(id)?.review??lib.profiles.get(id).review,texts:texts(id)}))
   window.prepare=async ({lines,cached})=>{
     for(const [s,row] of cached)if(!lib.encoded.has(s))lib.encoded.set(s,{tokens:row.tokens,vector:vector(row.vector)})
     await prepareTexts(lib,lines)
     return lines.map(s=>{
       const r=lib.encoded.get(s)
       return [s,{tokens:r.tokens,vector:btoa(String.fromCharCode(...new Uint8Array(r.vector.slice().buffer)))}]
     })
   }
   window.run=async q=>{
     const img=vector(q),hits=rank(img),ids=hits.slice(0,5).map(r=>r.id)
     const fs=await shortlistFeatures(lib,ids)
     const p9=compareP9(hits,img,fs)
     const d=decide(ids.map(id=>({id,prompts:scoreTexts(img,texts(id),lib.encoded)})))
     if(!d.complete||d.p9!==p9.winner||p9.rows.some((r,i)=>r.p9!==d.candidates[i].prompts[8].cosine))throw Error('P9 parity')
     return d
   }
 })
 const pool=new Set()
 const cache=existsSync(dir+'new.json')?read('new.json'):{}
 let n=0
 for(const x of inputs){
   if(!x.image){
     if(!cache[x.hash]){
       const bytes=readFileSync('D:/birdnet-photos/'+x.path)
       assert.equal(createHash('sha256').update(bytes).digest('hex'),x.hash)
       cache[x.hash]=await page.evaluate(b=>window.encode(b),bytes.toString('base64'))
       save('new.json',cache)
     }
     x.image=cache[x.hash]
   }
   x.ranked=await page.evaluate(q=>window.rank(q),x.image)
   if(ref.has(x.hash))assert.deepEqual(x.ranked.slice(0,20),ref.get(x.hash))
   for(const [id] of x.ranked.slice(0,5))pool.add(id)
   if(++n%100===0)console.log('ranked',n)
 }
 const prov=await page.evaluate(ids=>window.prompts(ids),[...pool])
 const lines=[...new Set(prov.flatMap(r=>r.texts))]
 console.log('species, texts',pool.size,lines.length)
 const rev=read('../r15.5/baseline.json').model
 const file='text-'+rev+'.json'
 const encoded=new Map(existsSync(dir+file)?read(file):[])
 for(let i=0;i<lines.length;i+=64){
   const batch=lines.slice(i,i+64)
   const result=await page.evaluate(p=>window.prepare(p),{lines:batch,cached:batch.filter(t=>encoded.has(t)).map(t=>[t,encoded.get(t)])})
   for(const [k,v] of result)encoded.set(k,v)
   save(file,[...encoded])
   if(i%320===0)console.log('texts',encoded.size)
 }
 save('prompt-provenance.json',{revision:rev,source:'R17.2-species-knowledge-draft-711.json',species:prov.map(p=>({...p,tokens:p.texts.map(s=>encoded.get(s).tokens)}))})
 for(const x of inputs)x.decision=await page.evaluate(q=>window.run(q),x.image)
 save('scored.json',inputs)
 console.log('complete',inputs.length)
}finally{await browser.close();await server.close()}
