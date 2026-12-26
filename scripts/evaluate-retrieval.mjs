// Replay the actual browser ranking and representation code with the frozen image vectors.
import { createServer } from 'vite'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { argv } from 'node:process'
import assert from 'node:assert/strict'
import console from 'node:console'
import { Blob } from 'node:buffer'

const root = 'tools/ai/outputs/'
const run = root + 'v06-3/private/run-1/'
const name = argv[2]
assert.ok(name && /^[a-z0-9-]+$/i.test(name), 'Supply a fresh export name')
const out = run + name
function checked(path, hash, binary = false) {
  const bytes = readFileSync(path)
  const value = binary ? bytes : JSON.parse(bytes)
  assert.equal(createHash('sha256').update(binary ? bytes : JSON.stringify(value)).digest('hex'), hash)
  return value
}
function frozen(path, hash) {
  return JSON.parse(checked(path, hash, true))
}
function average(values) {
  const available = values.filter(x => x !== null)
  return available.length ? available.reduce((a,b) => a+b, 0) / available.length : null
}
function summarize(group, method, rows) {
  const mean = key => average(rows.map(r => r[key]))
  const summary = { group, method, photos: rows.length, speciesN: rows.filter(r => r.rank).length,
    familyN: rows.filter(r => r.first).length, familyAccuracy: mean('familyAccuracy'),
    firstFamilyPosition: mean('first'), distinctFamilyRank: mean('familyRank') }
  for (const [i, { k }] of rows[0].at.entries()) {
    for (const key of ['recall', 'certain', 'possible', 'purity', 'familyHit', 'familyRecall']) {
      summary[key + k] = average(rows.map(r => r.at[i][key]))
    }
  }
  return summary
}

const server = await createServer({ configFile: false, server: { middlewareMode: true, watch: null },
  appType: 'custom', optimizeDeps: { noDiscovery: true } })
try {
  const load = path => server.ssrLoadModule('/' + path + '.ts')
  const { rankCandidates } = await load('src/modules/identification/service')
  const { measure } = await load('src/modules/identification/research')
  const { retrieval, rankRetrieval } = await load('src/modules/identification/retrieval')
  const { projectBirds } = await load('scripts/data/directory')
  const { validateResearch, vector } = await load('src/infrastructure/research')
  const { hashes } = await load('src/infrastructure/release')
  const { variants, loadMorphology, morphologyData } = await load('src/infrastructure/morphology')
  const master = checked('public/local-ai/birds.json', hashes['birds.json'])
  const manifest = checked('public/local-ai/embeddings.json', hashes['embeddings.json'])
  const birds = new Map(master.species.map(b => [b.id, b]))
  const matrix = { species: manifest.rows.map(r => birds.get(r.speciesId)),
    vectors: new Float32Array(Uint8Array.from(checked('public/local-ai/text.f32', hashes['text.f32'], true)).buffer) }
  const base = await validateResearch(Uint8Array.from(readFileSync(root + 'ai-a03-3/private/vectors.json')).buffer,
    projectBirds(master))
  const pack = await loadMorphology(new Blob([readFileSync(run + 'v06.json')]), base)
  const inputs = frozen(root + 'v05/run-2/inputs.json', '190a0a320aa607f80740c30e195a79b50c9097ba85b7d4d73b4145f8c41d7f3f')
  const previous = frozen(run + 'replay-1/cases.json', '852622e20de8b8dfcd4cc3ea10ee18c4b0756ca909a0245b59596dcb4b8bbaaa')
  // V05 omitted vectors for targets outside coverage. Recover these by exact photo hash.
  const controlsCache = frozen(root + 'ai-a06-1/verified/replay-2/private/queries.json',
    '6b027e16b1a51884f498d115160474c017fd018720c46e0371d47a5fb2cfef84')
  const images = new Map(inputs.cases.map(c => [c.sha256, c]))
  const methods = new Map(variants.map(v => [v, morphologyData(pack, base, v)]))
  for (const key of Object.keys(pack.experiments)) {
    const [mode, level, template] = key.split('/')
    methods.set(key, morphologyData(pack, base, 'B', { mode, level, template }))
  }
  assert.equal(methods.size, 42)
  const cases = [], summary = []
  for (const [group, photos] of Object.entries(previous)) {
    const metrics = new Map()
    for (const { sha256, index, target, traits, second } of photos) {
      const cached = images.get(sha256)
      assert.equal(cached.target, target)
      const image = vector(cached.image ?? controlsCache[sha256])
      const expected = base.byId.get(target)
      const matches = rankCandidates(image, matrix)
      assert.equal(matches.length, 623)
      const covered = matches.filter(m => pack.rows[m.id])
      assert.equal(covered.length, 28)
      const results = {}
      function record(label, ranking) {
        const { species, metrics: result } = ranking
        if (!metrics.has(label)) metrics.set(label, [])
        metrics.get(label).push(result)
        results[label] = { metrics: result, orderedScores: species.map(s => [s.id, s.score]) }
      }
      const controls = retrieval(matches.map(m => ({ id: m.id, taxonomy: m.score,
        characteristic: traits.B[m.id] ?? null })), base.byId, expected)
      assert.equal(controls.full.metrics.rank, second.BioCLIP.rank)
      assert.equal(controls.matched.species.length, 28)
      record('BioCLIP-623', controls.full)
      record('BioCLIP-28', controls.matched)
      for (const [label, view] of methods) {
        const candidates = measure(covered, image, view.profiles).map(r => {
          assert.ok(r.characteristic !== null && Math.abs(r.characteristic - traits[label][r.id]) < 1e-6)
          return { id: r.id, family: base.byId.get(r.id).family, score: r.characteristic }
        })
        record(label, rankRetrieval(candidates, expected))
      }
      cases.push({ group, index, sha256, target, results })
    }
    for (const [method, rows] of metrics) summary.push(summarize(group, method, rows))
  }
  assert.equal(cases.length, 190)
  assert.equal(new Set(cases.map(c => c.sha256)).size, 190)
  const catalogue = Object.fromEntries([...base.byId].map(([id, b]) => [id, [b.englishName, b.family]]))
  mkdirSync(out)
  const write = (file, content) => writeFileSync(out + '/' + file, content, { flag: 'wx' })
  write('cases.json', JSON.stringify({ characteristics: methods.get('B').characteristics, taxonomy: hashes['text.f32'],
    catalogue, cases }))
  write('summary.json', JSON.stringify(summary, null, 2))
  write('summary.csv', [Object.keys(summary[0]), ...summary.map(Object.values)].map(row => row.join(',')).join('\n'))
  console.log(out, cases.length, 'images,', methods.size, 'representations,', summary.length, 'summary rows')
} finally {
  await server.close()
}
