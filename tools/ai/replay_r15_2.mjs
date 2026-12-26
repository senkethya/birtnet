// Run from the repository root. This process has no HTTP listener or production writes.
import { createServer } from 'vite'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const root = 'tools/ai/outputs/'
const stage = root + 'r15.2/'
const old = root + 'r14/'
const out = root + 'r15.2-evaluation/'
const read = path => JSON.parse(readFileSync(path))
function verify(path, expected) {
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), expected, path)
}
verify(stage + 'manifest.json', 'e8ebdf40257e1132be3c73af4f12690b8386a32f0da4f9953c5c23ef20a40bf1')
const release = read(stage + 'manifest.json')
for (const [name, hash] of Object.entries(release.sha256)) verify(stage + name, hash)
for (const [name, hash] of Object.entries(release.inputs)) verify(old + name, hash)
const previous = read(old + 'summary.json')
for (const [name, hash] of Object.entries(previous.assets)) {
  if (!name.includes('v08')) verify(name.replaceAll('\\', '/'), hash)
}
assert.equal(previous.revision, release.model)
assert.equal(previous.tree, release.tree)
const images = read(old + 'private/images.json')
const scores = read(old + 'private/scores.json')
const stagedRegion = read(stage + 'occurrence/cambodia.json')
const master = read(stage + 'master/birds.json')
const pack = read(stage + 'official.json')
const prior = read('tools/ai/outputs/r12/official.json')
assert.equal(prior.scale, pack.scale)
const ids = (rows, region) => rows.map(r => r.id ?? r.speciesId).filter(id => region.verifiedRecorded.includes(id))
const active = read('data/occurrence/cambodia.json')
const populations = {
  previous: ids(prior.rows, active),
  staged: ids(pack.rows, stagedRegion),
  birdnet: ids(read('public/local-ai/embeddings.json').rows, active),
}
const { previous: a, staged: b, birdnet: c } = populations
const shared = a.filter(id => b.includes(id) && c.includes(id))
const expanded = b.filter(id => c.includes(id))
assert.deepEqual([a.length, b.length, c.length, shared.length], [542, 601, 623, 542])
assert.equal(new Set(images.map(q => q.sha256)).size, previous.unique)
assert.equal(images.length, previous.unique)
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
  const results = []
  for (const q of images) {
    const cached = scores[q.sha256].native
    const staged = classify(vector(q.O), data).species.map(r => [r.id, r.score])
    const native = { previous: cached.Official, staged, birdnet: cached.B }
    for (const [key, ranking] of Object.entries(native)) {
      assert.equal(ranking.length, populations[key].length)
      assert.deepEqual(new Set(ranking.map(([id]) => id)), new Set(populations[key]))
      assert.ok(ranking.every(([,v],i) => Number.isFinite(v) && (!i || v <= ranking[i-1][1])))
    }
    // Stable restriction preserves the native cosine order, including any ties.
    assert.deepEqual(staged.filter(([id]) => shared.includes(id)), cached.Official)
    const runs = { native, matched: {}, expandedPair: {} }
    for (const [key, ranking] of Object.entries(native)) {
      runs.matched[key] = ranking.filter(([id]) => shared.includes(id))
      if (key !== 'previous') runs.expandedPair[key] = ranking.filter(([id]) => expanded.includes(id))
    }
    for (const [scope, models] of Object.entries(runs)) {
      for (const [classifier, ranking] of Object.entries(models)) {
        const rank = ranking.findIndex(([id]) => id === q.target) + 1
        results.push({ sha256:q.sha256, uuid:q.target || '', scope, classifier, candidates:ranking.length,
          rank:rank || null, cosine:rank ? ranking[rank-1][1] : null, top10:ranking.slice(0,10) })
      }
    }
  }
  mkdirSync(out, {recursive:true})
  writeFileSync(out + 'replay.json', JSON.stringify({populations, shared, expanded, results}))
  console.log('Verified cached rankings and scores for', images.length, 'images. Matched pools:', shared.length, expanded.length)
} finally {
  await server.close()
}
