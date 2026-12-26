// Compare the frozen R15.4 arm with both the classifier and the Research UI scorer.
import { createServer } from 'vite'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import console from 'node:console'

const root = 'tools/ai/outputs/'
const out = root+'r15.5/'
const load = path => JSON.parse(readFileSync(path))
function verify(path, hash) {
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),hash,path)
}
verify(out+'manifest.json','8290bde241b54e20369d3e5639035c3ed5a29188344d834df6887adc1c815983')
const manifest = load(out+'manifest.json')
for (const [name,hash] of Object.entries(manifest.sha256)) verify(out+name,hash)
const replay = root+'r15.4/replay.json'
const images = root+'r14/private/images.json'
verify(replay,manifest.evaluation.replay)
verify(images,manifest.evaluation.images)
const reference = new Map(load(replay).filter(r=>r.method==='verified' && r.corrected && r.scope==='native')
  .map(r=>[r.sha256,r]))
const pack = load(out+'baseline.json')
const master = load(out+'master/birds.json')
const birds = new Map(master.species.map(b=>[b.id,b]))
const server = await createServer({
  configFile:false,server:{middlewareMode:true,watch:null},appType:'custom',optimizeDeps:{noDiscovery:true},
  resolve:{alias:{'../../../data/occurrence/cambodia.json':resolve(out+'occurrence/cambodia.json')}},
})
try {
  const module = path => server.ssrLoadModule('/src/'+path+'.ts')
  const { validateRegion,isEligible } = await module('modules/identification/eligibility')
  const { classify } = await module('modules/identification/official')
  const { vector } = await module('infrastructure/research')
  const { localTree,frozenPins } = await module('infrastructure/useTree')
  verify(out+'baseline.json',frozenPins.mapping)
  verify(out+'baseline.f32',frozenPins.embeddings)
  validateRegion(manifest.catalogue.masterSha256,master.species)
  const data = {scale:pack.scale,species:pack.rows.map(r=>birds.get(r.id)),
    taxonomy:new Map(pack.rows.map(r=>[r.id,r.lineage])),
    vectors:new Float32Array(Uint8Array.from(readFileSync(out+'baseline.f32')).buffer)}
  const recorded = pack.rows.filter(r=>r.policy==='verifiedRecorded')
  assert.equal(recorded.length,625)
  assert.deepEqual(data.species.filter(b=>isEligible(b)).map(b=>b.id),recorded.map(r=>r.id))
  assert.equal(data.species.filter(b=>isEligible(b,true)).length,675)
  const results = []
  let maxDelta = 0
  for (const q of load(images)) {
    const image = vector(q.O)
    const ranked = classify(image,data).species
    const scores = new Map(ranked.map(r=>[r.id,r.score]))
    const ui = localTree(recorded,scores,birds,data.scale)
    const ref = reference.get(q.sha256)
    const target = ranked.findIndex(r=>r.id===ref.uuid)
    const top20 = ranked.slice(0,20).map(r=>[r.id,r.score])
    assert.deepEqual(top20.slice(0,10),ref.top10)
    assert.equal(target+1||null,ref.rank)
    assert.equal(ranked[target]?.score??null,ref.cosine)
    assert.equal(ranked[target]?.probability??null,ref.correctProbability)
    assert.equal(ranked[0].probability,ref.winnerProbability)
    assert.equal(ui.species.rows.length,625)
    ui.species.rows.forEach((r,i)=>{
      assert.equal(r.id,ranked[i].id)
      assert.equal(r.cosine,ranked[i].score)
      maxDelta = Math.max(maxDelta,Math.abs(r.probability-ranked[i].probability))
    })
    results.push({...ref,top20})
  }
  assert.equal(new Set(results.map(r=>r.sha256)).size,322)
  assert.ok(maxDelta<1e-12)
  writeFileSync(out+'replay.json',JSON.stringify({maxDelta,results}))
  console.log('Verified all 322 cases. Maximum UI softmax delta',maxDelta)
} finally {
  await server.close()
}
