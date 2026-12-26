// Taxonomic retrieval only. Input vectors and probes are already normalized.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const root = 'tools/ai/outputs/'
const out = root + 'r10/private/'
const read = path => JSON.parse(readFileSync(path))
const master = read('public/local-ai/birds.json')
const eligible = new Set(read('data/occurrence/cambodia.json').verifiedRecorded)
const byId = rows => new Map(rows.map(r => [r.id, r]))
const families = byId(master.families)
const genera = byId(master.genera)
const birds = byId(master.species.map(s => {
  const g = genera.get(s.genusId)
  return { id: s.id, species: s.englishName, genus: g.scientificName,
    family: families.get(g.familyId).scientificName }
}))
const population = [...eligible].map(id => birds.get(id))
assert.equal(population.length, 623)
const { rows, info } = read(out + 'images.json')
const cache = read(out + 'prompts.json')
const control = read(root + 'v08/private/v08.json').profiles
const vocabulary = read('tools/ai/private/characteristics/V07-genus-vocabulary.json').genera

// Map the two description slots separately into the existing ordered prompt builder.
function rule(group, spec) {
  const fields = { order: group.orderScientificName, family: group.familyScientificName,
    genus: group.scientificName, familyBirdType: group.familyContext, genusBirdType: group.commonGroups,
    familyGroupDescription: spec.familyGroupDescription, genusGroupDescription: spec.genusGroupDescription }
  const parts = spec.fields.flatMap(key => {
    assert.ok(Object.hasOwn(fields, key), key)
    return [fields[key]].flat().map(x => x?.trim()).filter(Boolean)
  })
  assert.ok(parts.length)
  return { genusId: group.id, genus: group.scientificName, familyId: group.familyId,
    representation: 'G04', fields: ['groupDescription'], groupDescription: parts }
}

function measure(q, method, level, ranking, k) {
  const selected = ranking.slice(0, k).map(hit => level === 'family' ? hit.family : hit.name)
  const kept = population.filter(b => selected.includes(b[level]))
  const truth = birds.get(q.target)
  const unrelated = population.filter(b => b.family !== truth.family).length
  const retained = kept.some(b => b.id === truth.id)
  const retrieved = selected.includes(truth[level])
  assert.equal(retained, retrieved && eligible.has(q.target))
  return { photo: q.photo, sha256: q.sha256, ...truth, eligible: eligible.has(q.target),
    method, level, k, selected: selected.join('|'), retrieved, retained,
    candidates: kept.length, eliminated: population.length - kept.length,
    eliminatedPct: 100 * (population.length - kept.length) / population.length,
    unrelated, unrelatedEliminated: unrelated - kept.filter(b => b.family !== truth.family).length }
}

const server = await createServer({ configFile: false, server: { middlewareMode: true, watch: null },
  appType: 'custom', optimizeDeps: { noDiscovery: true } })
try {
  const load = path => server.ssrLoadModule('/src/' + path + '.ts')
  const { vector } = await load('infrastructure/research')
  const { decodeV07 } = await load('infrastructure/v07')
  const { prepareAdaptive, adaptivePrompt } = await load('infrastructure/adaptive')
  const { scoreMethod, adaptiveRanking, allMethods } = await load('modules/identification/v07')
  const path = root+'v07/private/'
  const pack = decodeV07(Uint8Array.from(readFileSync(path+'v07.json')).buffer, read(path+'v071/extra.json'))
  const group = vocabulary.find(g => g.scientificName === 'Terpsiphone')
  const spec = { fields: ['family','genus','genusGroupDescription'],
    genusGroupDescription: ['dark-crested','long-tailed'] }
  const override = rule(group, spec)
  const experiment = await prepareAdaptive({ ...control,
    genusOverrides: [...control.genusOverrides.filter(g => g.genusId !== group.id), override] },
  pack, async prompts => prompts.map(prompt => {
    const item = cache[prompt]
    assert.equal(item?.revision, '2957b322090f9cb17ae72c71981c7218a28d81e0', prompt)
    return { tokens: item.tokens, vector: vector(item.vector) }
  }))
  const probe = pack.G04.find(g => g.id === group.id)
  const prompt = adaptivePrompt(override, probe)
  assert.equal(prompt, 'Monarchidae, Terpsiphone, dark-crested, long-tailed')
  assert.equal(adaptivePrompt(rule(group, { fields: ['genus','familyGroupDescription','order',
    'family','familyBirdType','genusBirdType','genusGroupDescription'],
    familyGroupDescription: ['test',' ']}), probe),
  'Terpsiphone, test, Passeriformes, Monarchidae, monarch, paradise-flycatcher, paradise-flycatcher')
  assert.deepEqual(pack.G04.filter((p,i) => p !== experiment.prepared.G04[i]), [probe])
  const cases = []
  for (const q of rows) {
    const image = vector(q.image)
    const results = allMethods.map(m => [m,scoreMethod(image, pack, m)])
    results.push(['Adaptive',adaptiveRanking(image, pack, control)],
      ['Adaptive+description',adaptiveRanking(image, pack, experiment)])
    for (const [method, result] of results) {
      assert.equal(result.families.length, 93)
      assert.equal(result.genera.length, method.startsWith('F') ? 0 : 352)
      for (const k of [1,3]) {
        cases.push(measure(q, method, 'family', result.families, k))
        if (result.genera.length) cases.push(measure(q, method, 'genus', result.genera, k))
      }
    }
  }
  writeFileSync(out+'cases.json', JSON.stringify({ info, control, spec, prompt, tokens: cache[prompt].tokens, cases }))
} finally {
  await server.close()
}
