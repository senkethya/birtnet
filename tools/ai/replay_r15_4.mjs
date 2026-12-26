// Run from the repository root. This process has no HTTP listener or production writes.
import { createServer } from 'vite'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const root = 'tools/ai/outputs/'
const stage = root + 'r15.2/'
const old = root + 'r14/'
const out = root + 'r15.4/'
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
const prior = root+'r15.3/'
verify(out+'freeze.json','6c728982e97f596be9991fbd0270ba6a4ec76eddc09329b4091c14076de4e251')
for (const [name,digest] of Object.entries(read(out+'freeze.json').sha256)) verify(out+name,digest)
verify(prior+'summary.json','f6b464cf365ff419aa24dd037b8d1aba5be2c0e18e37f6b27bece32f70c808fa')
for (const [name,digest] of Object.entries(read(prior+'summary.json').sha256)) verify(prior+name,digest)
const r153 = new Map(read(prior+'replay.json').results.filter(r=>r.method!=='P0' && r.scope==='native')
  .map(r=>[r.sha256,r]))
const pack = read(stage+'official.json')
const historical = readFileSync(out+'historical.f32')
const decisions = new Map(read(out+'mapping-decisions.json').map(r=>[r.id,r]))
const profiles = ['P0','P1','verified','P2','P2-owl','P3']
const digest = data=>createHash('sha256').update(data).digest('hex')
const results = []
const packages = {}
const besra = '843a6303-2035-4e5f-a724-cfe2e1df3eb9'
const group = new Set([...decisions.values()].filter(r=>['Terpsiphone affinis','Terpsiphone incei'].includes(r.scientificName)).map(r=>r.id))
assert.equal(group.size,2)
function extension(method) {
  if (method==='P0') return []
  const dir = method==='P3' ? out+'p3/' : prior
  const meta = read(dir+'manifest.json')
  assert.equal(meta.model,pack.model)
  assert.equal(meta.tree,pack.tree)
  verify(dir+'extension.f32',meta.extensionSha256)
  const generated = readFileSync(dir+'extension.f32')
  return meta.rows.map(r=>{
    const d = decisions.get(r.id)
    const verified = d.classification==='VERIFIED_SYNONYM'
    const isolated = method==='P2-owl' && d.isolatedProbeIndex!==null
    const use = isolated || (d.selectedIndex!==null &&
      (['P2','P2-owl'].includes(method) || (verified && method==='verified')))
    const record = use ? d : r
    const data = use ? historical : generated
    const bytes = data.subarray(record.offset*3072,(record.offset+1)*3072)
    assert.equal(digest(bytes),record.sha256)
    const index = use ? d.selectedIndex ?? d.isolatedProbeIndex : null
    const source = isolated ? 'owlet_diagnostic' : use ? d.classification : 'generated_canonical'
    return {id:r.id,index,source,bytes,sha256:record.sha256,lineage:use?d.sourceLabel[0]:r.input[0]}
  })
}

async function evaluate(corrected) {
  const dir = corrected ? out+'besra/' : stage
  const master = read(dir+'master/birds.json')
  const birds = new Map(master.species.map(r=>[r.id,r]))
  const server = await createServer({
    configFile:false,server:{middlewareMode:true,watch:null},appType:'custom',optimizeDeps:{noDiscovery:true},
    resolve:{alias:{'../../../data/occurrence/cambodia.json':resolve(dir+'occurrence/cambodia.json')}},
  })
  try {
    const load = name=>server.ssrLoadModule('/src/'+name+'.ts')
    const {validateRegion,isEligible} = await load('modules/identification/eligibility')
    validateRegion(read(dir+'master/manifest.json').masterSha256,master.species)
    const {officialData,classify} = await load('modules/identification/official')
    const {checkUnit} = await load('modules/identification/service')
    const {vector} = await load('infrastructure/research')
    const base = readFileSync(stage+'official.f32')
    const original = officialData(pack,Uint8Array.from(base).buffer,master.species,previous.revision)
    const shared = new Set(original.species.filter(b=>isEligible(b)).map(b=>b.id))
    const native = new Set(master.species.filter(b=>isEligible(b)).map(b=>b.id))
    assert.equal(shared.size,601-Number(corrected))
    assert.equal(native.size,626-Number(corrected))
    assert.equal(native.has(besra),!corrected)
    assert.ok(isEligible(birds.get(besra),true))
    const baseline = new Map()
    for (const method of profiles) {
      const extra = extension(method)
      const species = [...original.species,...extra.map(e=>birds.get(e.id))]
      const taxonomy = new Map([...original.taxonomy,...extra.map(e=>[e.id,e.lineage])])
      const indices = [...pack.rows,...extra].map(r=>r.index).filter(i=>i!==null)
      assert.equal(new Set(indices).size,indices.length)
      assert.equal(taxonomy.size,species.length)
      assert.equal(species.length,method==='P0'?674:711)
      const suffix = Buffer.concat(extra.map(e=>e.bytes))
      const vectors = new Float32Array(Uint8Array.from(Buffer.concat([base,suffix])).buffer)
      for (let i=0;i<extra.length;i++) checkUnit(vectors.subarray((674+i)*768,(675+i)*768))
      const data = {species,taxonomy,vectors,scale:original.scale}
      if (!corrected) {
        packages[method] = {published:indices.length,generated:species.length-indices.length,
          suffixSha256:digest(suffix),rows:extra.map(({id,index,source,sha256,lineage})=>({id,index,source,sha256,lineage}))}
        if (extra.length) writeFileSync(out+method+'.f32',suffix)
      } else assert.equal(digest(suffix),packages[method].suffixSha256)
      const members = method==='P0'?shared:native
      assert.equal(species.filter(b=>isEligible(b,true)).length,method==='P0'?646:675)
      for (const [i,q] of images.entries()) {
        const image = vector(q.O)
        const ranking = classify(image,data).species
        const scores = ranking.map(r=>[r.id,r.score])
        assert.deepEqual(new Set(scores.map(r=>r[0])),members)
        if (i===0) {
          const changed = {...q,target:besra}
          assert.deepEqual(classify(vector(changed.O),data).species,ranking)
          assert.ok(classify(image,data,true).species.some(r=>r.id===besra))
        }
        if (method==='P0') baseline.set(q.sha256,ranking)
        const matched = baseline.get(q.sha256)
        assert.deepEqual(scores.filter(([id])=>shared.has(id)),matched.map(r=>[r.id,r.score]))
        // Identical prefix and score order: reuse the actual P0 softmax on the shared pool.
        const ref = reference.get(q.sha256)
        for (const [scope,rows] of [['native',ranking],['matched',matched]]) {
          const pos = rows.findIndex(r=>r.id===ref.uuid)
          const target = rows[pos]
          const top10 = rows.slice(0,10).map(r=>[r.id,r.score])
          if (!corrected && scope==='native' && ['P0','P1'].includes(method)) {
            const expected = method==='P0'?ref:r153.get(q.sha256)
            assert.deepEqual(top10,expected.top10)
            assert.equal(pos+1||null,expected.rank)
            assert.equal(target?.score??null,expected.cosine)
          }
          results.push({method,scope,corrected,sha256:q.sha256,uuid:ref.uuid,candidates:rows.length,
            rank:pos+1||null,cosine:target?.score??null,top10,
            pairRank:rows.findIndex(r=>group.has(r.id))+1||null,
            winnerProbability:rows[0].probability,correctProbability:target?.probability??null})
        }
      }
    }
  } finally { await server.close() }
}
await evaluate(false)
await evaluate(true)
assert.equal(results.length,322*6*2*2)
writeFileSync(out+'profiles.json',JSON.stringify(packages))
writeFileSync(out+'replay.json',JSON.stringify(results))
console.log('Frozen baseline checks passed.',results.length,'cases',digest(readFileSync(out+'replay.json')))
