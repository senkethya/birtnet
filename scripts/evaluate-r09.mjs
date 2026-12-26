// Replay the actual browser ranking and representation code with the frozen image vectors.
import { createServer } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import console from 'node:console'


const root = 'tools/ai/outputs/'
const out = root + 'r09/private/'
const dir = root + 'v08/private/'
function checked(path, hash, binary = false) {
  const bytes = readFileSync(path)
  const value = binary ? bytes : JSON.parse(bytes)
  assert.equal(createHash('sha256').update(binary ? bytes : JSON.stringify(value)).digest('hex'), hash)
  return value
}
const server = await createServer({ configFile: false, server: { middlewareMode: true, watch: null },
  appType: 'custom', optimizeDeps: { noDiscovery: true } })
try {
  const load = path => server.ssrLoadModule('/' + path + '.ts')
  const { rankCandidates } = await load('src/modules/identification/service')
  const { projectBirds } = await load('scripts/data/directory')
  const { validateResearch, vector } = await load('src/infrastructure/research')
  const { hashes } = await load('src/infrastructure/release')
  const master = checked('public/local-ai/birds.json', hashes['birds.json'])
  const manifest = checked('public/local-ai/embeddings.json', hashes['embeddings.json'])
  const birds = new Map(master.species.map(b => [b.id, b]))
  const matrix = { species: manifest.rows.map(r => birds.get(r.speciesId)),
    vectors: new Float32Array(Uint8Array.from(checked('public/local-ai/text.f32', hashes['text.f32'], true)).buffer) }
  const base = await validateResearch(Uint8Array.from(readFileSync(root + 'ai-a03-3/private/vectors.json')).buffer,
    projectBirds(master))
  const { decodeV07 } = await load('src/infrastructure/v07')
  const { decodeV08 } = await load('src/infrastructure/v08')
  const { allMethods } = await load('src/modules/identification/v07')
  const v7 = root + 'v07/private/'
  const bytes = path => Uint8Array.from(readFileSync(path)).buffer
  const tax = decodeV07(bytes(v7 + 'v07.json'), JSON.parse(readFileSync(v7 + 'v071/extra.json')))
  const { combined, adaptive } = await decodeV08(bytes(dir + 'v08.json'), base)
  const eligible = new Set(JSON.parse(readFileSync('data/occurrence/cambodia.json')).verifiedRecorded)
  const { speciesRows, orderRows, taxonomicRows, candidates } = await load('src/modules/identification/recognition')
  const methods = [...allMethods, 'Adaptive']
  const read = file => JSON.parse(readFileSync(file))
  const queries = read(out + 'queries.json')
  assert.equal(queries.filter(q => q.origin === 'historical').length, 223)
  const frozen = read(dir + 'run-2/cases.json').filter(r => r.population === 'expanded')
  assert.equal(frozen.length, 223)
  const catalogue = Object.fromEntries([...base.byId].map(([id, bird]) => [id, {
    name: bird.englishName, family: bird.family, genus: bird.scientificName.split(' ')[0],
    eligible: eligible.has(id), covered: combined.profiles.has(id) && eligible.has(id)
  }]))
  const scores = {}
  for (const [i, q] of queries.entries()) {
    if (!q.image) {
      assert.ok(!q.target)
      continue
    }
    const digest = createHash('sha256').update(q.image).digest('hex')
    q.vector = digest
    const image = vector(q.image)
    delete q.image
    if (!scores[digest]) {
      const rows = speciesRows(image, rankCandidates(image, matrix), eligible, base.byId, { C: combined.profiles })
      const ranked = key => orderRows(rows.filter(r => r.values[key]), key).map(r => [r.id, r.values[key].score])
      const B = ranked('B'), C = ranked('C')
      assert.deepEqual([B.length, C.length], [623,405])
      assert.ok(C.every(([id]) => catalogue[id].covered))
      const { families, genera } = taxonomicRows(image, tax, adaptive, methods)
      const taxonomy = {}
      for (const m of methods) {
        const list = items => orderRows(items, m).map(r => [r.name, r.values[m].score])
        const F = list(families), G = m.startsWith('F') ? [] : list(genera)
        assert.equal(F.length, 93)
        if (G.length) {
          assert.equal(G.length, 352)
          const union = candidates(rows, 'union', F[0][0], 0, G[0][0])
          assert.deepEqual(union.map(r => r.id), rows.filter(r => r.family === F[0][0]).map(r => r.id))
        }
        taxonomy[m] = { F, G }
      }
      scores[digest] = { B, C, taxonomy }
    }
    if (i < 223) {
      const prev = frozen[i]
      assert.deepEqual([q.group, q.sha256, q.target], [prev.group, prev.sha256, prev.target])
      const { B, C, taxonomy } = scores[digest]
      for (const [list, expected] of [[B, prev.B], [C, prev.V08]]) {
        assert.equal(list[0][0], expected.winner)
        assert.equal(list.findIndex(([id]) => id === q.target) + 1 || null, expected.rank)
      }
      assert.equal(taxonomy.G04.F[0][0], prev.G04.family)
      assert.equal(taxonomy.Adaptive.F[0][0], prev.adaptive.family)
    }
  }
  const files = ['public/local-ai/encoder.onnx','public/local-ai/text.f32','public/local-ai/embeddings.json',
    'public/local-ai/birds.json','data/occurrence/cambodia.json',dir+'v08.json',v7+'v07.json',v7+'v071/extra.json',
    'src/modules/identification/recognition.ts','src/modules/identification/v07.ts',out+'queries.json']
  const revisions = Object.fromEntries(files.map(p => [p, createHash('sha256').update(readFileSync(p)).digest('hex')]))
  writeFileSync(out+'scores.json', JSON.stringify({ queries, catalogue, scores, revisions }))
  console.log(Object.keys(scores).length, 'distinct vectors, all frozen checks passed', revisions)
} finally {
  await server.close()
}
