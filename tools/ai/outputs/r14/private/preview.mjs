// Replay BirdNet's actual production and research modules from the repository root.
import {createServer} from 'vite'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const root='tools/ai/outputs/', out=root+'r14/private/'
const read = path => JSON.parse(readFileSync(path))
const bytes = path => Uint8Array.from(readFileSync(path)).buffer
const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null},appType:'custom',optimizeDeps:{noDiscovery:true}})
try {
 const load = path => server.ssrLoadModule('/'+path+'.ts')
 const {hashes,revision}=await load('src/infrastructure/release')
 const asset = name => {
   const path='public/local-ai/'+name, json=name.endsWith('.json')
   const value=json?read(path):bytes(path)
   assert.equal(createHash('sha256').update(json?JSON.stringify(value):new Uint8Array(value)).digest('hex'),hashes[name])
   return value
 }
 const master=asset('birds.json'), emb=asset('embeddings.json')
 const birds=new Map(master.species.map(b=>[b.id,b]))
 const matrix={species:emb.rows.map(r=>birds.get(r.speciesId)), vectors:new Float32Array(asset('text.f32'))}
 const {projectBirds}=await load('scripts/data/directory')
 const {validateResearch,vector}=await load('src/infrastructure/research')
 const {decodeV08}=await load('src/infrastructure/v08')
 const base=await validateResearch(bytes(root+'ai-a03-3/private/vectors.json'),projectBirds(master))
 const {combined}=await decodeV08(bytes(root+'v08/private/v08.json'),base)
 const {rankCandidates}=await load('src/modules/identification/service')
 const {speciesRows,orderRows}=await load('src/modules/identification/recognition')
 const {officialData,classify}=await load('src/modules/identification/official')
 const {isEligible}=await load('src/modules/identification/eligibility')
 const {treeRanking}=await load('src/modules/identification/treeResearch')
 const pack=asset('official.json')
 const O=officialData(pack,asset('official.f32'),master.species,revision)
 const B=new Set(matrix.species.filter(s=>isEligible(s)).map(s=>s.id))
 const C=[...combined.profiles.values()].filter(p=>p.characteristic).map(p=>p.id)
 const ids=O.species.filter(s=>isEligible(s)).map(s=>s.id)
 const shared=ids.filter(id=>B.has(id)&&C.includes(id))
 assert.deepEqual([ids.length,B.size,C.length,shared.length],[542,623,405,355])
 const pop={Official:ids,B:[...B],V08:C,shared,encoded:[...combined.profiles.keys()]}
 writeFileSync(out+'populations.json',JSON.stringify(pop))
 const byId=new Map(pack.rows.map(r=>[r.id,r]))
 const results={}
 for (const q of read(out+'preview.json')) {
   const image=vector(q.B)
   const rows=speciesRows(image,rankCandidates(image,matrix),B,base.byId,{C:combined.profiles})
   const ranked=key=>orderRows(rows.filter(r=>r.values[key]),key).map(r=>[r.id,r.values[key].score])
   const raw=classify(vector(q.O),O)
   const original=raw.species.map(r=>[r.id,r.score])
   const byScore=new Map(original)
   const scores={B:ranked('B'),V08:ranked('C'),Official:original}
   const runs={}
   for(const scope of ['native','matched']) {
     const members=scope==='native'?ids:shared
     const mapping=members.map(id=>byId.get(id))
     const tree=treeRanking(Float64Array.from(members,id=>byScore.get(id)),mapping.map(r=>[r.lineage,'']),mapping,pack.scale)
     if(scope==='native') {
       assert.ok(tree.species.rows.every((r,i)=>r.id===raw.species[i].id && Math.abs(r.probability-raw.species[i].probability)<1e-12))
       for(const level of ['family','genus']) assert.equal(tree[level].rows[0].path,raw[level][0].name)
     }
     const run={family:tree.family.rows.map(r=>r.path),genus:tree.genus.rows.map(r=>r.path),probs:(scope==='native'?raw.species:tree.species.rows).map(r=>r.probability)}
     for(const key of Object.keys(scores)) {
       run[key]=scope==='native'?scores[key]:scores[key].filter(([id])=>shared.includes(id))
       assert.deepEqual(new Set(run[key].map(r=>r[0])),new Set(scope==='native'?pop[key]:shared))
     }
     assert.deepEqual(run.Official.map(r=>r[0]),tree.species.rows.map(r=>r.id))
     runs[scope]=run
   }
   results[q.sha256]=runs
 }
 writeFileSync(out+'preview-scores.json',JSON.stringify(results))
 console.log('Verified R12/R13',Object.keys(results).length)
} finally { await server.close() }
