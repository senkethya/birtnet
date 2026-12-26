// Run from the repository root. This process has no HTTP listener or production writes.
import { createServer } from 'vite'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const root = 'tools/ai/outputs/'
const stage = root + 'r15.2/'
const old = root + 'r14/'
const out = root + 'r15.3/'
const read = path => JSON.parse(readFileSync(path))
function verify(path, expected) {
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), expected, path)
}
verify(stage + 'manifest.json', 'e8ebdf40257e1132be3c73af4f12690b8386a32f0da4f9953c5c23ef20a40bf1')
const release = read(stage + 'manifest.json')
for (const [name, hash] of Object.entries(release.sha256)) verify(stage + name, hash)
for (const [name, hash] of Object.entries(release.inputs)) verify(old + name, hash)
const previous = read(old + 'summary.json')
const frozen = root + 'r15.2-evaluation/'
verify(frozen+'summary.json','1c8c1407fc91bc5ee50a807f91063597a821d753abbc55df9dab151bc7ce156e')
for (const file of ['replay.json','cases.csv']) verify(frozen+file, read(frozen+'summary.json').sha256[file])
const cache = old+'private/images.json'
verify(cache,previous.assets[cache.replaceAll('/','\\')])
const images = read(cache)
const reference = new Map(read(frozen+'replay.json').results
  .filter(r=>r.scope==='native' && r.classifier==='staged').map(r=>[r.sha256,r]))
const master = read(stage+'master/birds.json')
const pack = read(stage+'official.json')
const ext = read(out+'manifest.json')
assert.equal(ext.model,previous.revision)
assert.equal(ext.tree,previous.tree)
assert.equal(ext.variant,ext.publishedParity?'P1':'P1-experimental')
assert.equal(ext.publishedParity,ext.controls.length>=10 && ext.controls.every(c=>c.cosine>=.99999))
verify(out+'extension.f32',ext.extensionSha256)
const extra = readFileSync(out+'extension.f32')
assert.equal(extra.length,37*768*4)
const birds = new Map(master.species.map(r=>[r.id,r]))
const generated = new Set(ext.rows.map(r=>r.id))
assert.equal(generated.size,37)
assert.deepEqual(new Set([...pack.rows.map(r=>r.id),...generated]),new Set(birds.keys()))
assert.equal(reference.size,322)
assert.equal(new Set(images.map(q=>q.sha256)).size,322)
const server = await createServer({
  configFile: false, server: { middlewareMode: true, watch: null }, appType: 'custom',
  optimizeDeps: { noDiscovery: true },
  resolve: { alias: { '../../../data/occurrence/cambodia.json': resolve(stage + 'occurrence/cambodia.json') } },
})
try {
  const load = name => server.ssrLoadModule('/src/' + name + '.ts')
  const { validateRegion } = await load('modules/identification/eligibility')
  validateRegion(read(stage + 'master/manifest.json').masterSha256, master.species)
  const { officialData, classify } = await load('modules/identification/official')
  const { vector } = await load('infrastructure/research')
  const bytes = Uint8Array.from(readFileSync(stage + 'official.f32')).buffer
  const data = officialData(pack, bytes, master.species, previous.revision)
  const { checkUnit } = await load('modules/identification/service')
  const { isEligible } = await load('modules/identification/eligibility')
  const extended = {species:[...data.species], taxonomy:new Map(data.taxonomy), scale:data.scale,
    vectors:new Float32Array(Uint8Array.from(Buffer.concat([Buffer.from(bytes),extra])).buffer)}
  for (const [i,r] of ext.rows.entries()) {
    assert.equal(r.index,null)
    assert.equal(r.source,'generated_canonical')
    assert.equal(r.offset,i)
    assert.equal(r.scientificName,birds.get(r.id).scientificName)
    const row = extra.subarray(i*3072,(i+1)*3072)
    assert.equal(createHash('sha256').update(row).digest('hex'),r.sha256)
    checkUnit(new Float32Array(Uint8Array.from(row).buffer))
    extended.species.push(birds.get(r.id))
    extended.taxonomy.set(r.id,r.input[0])
  }
  const ids = (d,optional=false)=>d.species.filter(s=>isEligible(s,optional)).map(s=>s.id)
  const original = new Set(ids(data))
  const members = ids(extended)
  assert.deepEqual([original.size,ids(data,true).length,members.length,ids(extended,true).length],[601,646,626,675])
  const matched = {...extended,species:extended.species.slice(0,674),vectors:extended.vectors.subarray(0,674*768)}
  const results = []
  for (const q of images) {
    // No target or review metadata enters classification.
    const image = vector(q.O)
    const p0 = classify(image,data).species
    const p1 = classify(image,extended).species
    const restricted = classify(image,matched).species
    assert.deepEqual(restricted,p0)
    if (!results.length) {
      // An altered label must never affect the score path or its candidate pool.
      const rotated = { ...q, target:members.find(id=>id!==q.target) }
      assert.deepEqual(classify(vector(rotated.O),extended).species,p1)
      assert.deepEqual(classify(vector(q.O),extended,true).species.map(r=>r.id).sort(),ids(extended,true).sort())
    }
    const pair = r=>[r.id,r.score]
    assert.deepEqual(p1.filter(r=>original.has(r.id)).map(pair),p0.map(pair))
    assert.deepEqual(new Set(p1.map(r=>r.id)),new Set(members))
    const ref = reference.get(q.sha256)
    assert.deepEqual(p0.slice(0,10).map(pair),ref.top10)
    for (const [method,scope,ranking] of [['P0','native',p0],[ext.variant,'native',p1],
                                          ['P0','matched',p0],[ext.variant,'matched',restricted]]) {
      const index = ranking.findIndex(r=>r.id===ref.uuid)
      const target = ranking[index]
      if (method==='P0') {
        assert.equal(target?.score??null,ref.cosine)
        assert.equal(index+1||null,ref.rank)
      }
      results.push({method,scope,sha256:q.sha256,uuid:ref.uuid,candidates:ranking.length,
        rank:index+1||null,cosine:target?.score??null,top10:ranking.slice(0,10).map(pair),
        winnerProbability:ranking[0].probability,correctProbability:target?.probability??null})
    }
  }
  assert.equal(results.length,1288)
  writeFileSync(out+'replay.json',JSON.stringify({members,original:[...original],results}))
  console.log(ext.variant, 'verified',results.length,'records, 322 exact matched rankings')
} finally {
  await server.close()
}
