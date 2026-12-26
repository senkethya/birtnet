// Taxonomic retrieval only. Input vectors and probes are already normalized.
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import console from 'node:console'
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
assert.equal(createHash('sha256').update(readFileSync(out+'images.json')).digest('hex'),
  'ebf31390493a2fae6e6de9c6219971cf7a983c7521d70d6bcb45e7b78f319c26')
const { rows, info } = read(out + 'images.json')
const destination = root+'r11/private/'
const bundle = read(destination+'r11.json')
const prior = read(out+'cases.json')
const key = r => [r.sha256,r.method,r.level,r.k].join('/')
const baseline = new Map(prior.cases.filter(r => r.method.startsWith('Adaptive')).map(r => [key(r),r]))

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
  const { adaptiveRanking } = await load('modules/identification/v07')
  const path = root+'v07/private/'
  const pack = decodeV07(Uint8Array.from(readFileSync(path+'v07.json')).buffer, read(path+'v071/extra.json'))
  const { prepareR11 } = await load('infrastructure/r11')
  const { taxonomicRows, orderRows } = await load('modules/identification/recognition')
  const manual = await prepareR11(bundle, pack, 'manual-only')
  const expanded = await prepareR11(bundle, pack, 'priority-expanded')
  // Exercise the strict input checks and ensure no custom probe leaks into the control.
  const altered = read(destination+'r11.json')
  altered.rules[0].expectedPrompt += ' '
  await assert.rejects(prepareR11(altered,pack,'priority-expanded'), /prompt mismatch/)
  for (const [trial, config] of [['manual-only',manual],['priority-expanded',expanded]]) {
    const changed = pack.G04.filter((probe,i) => config.prepared.G04[i] !== probe)
    assert.deepEqual(new Set(changed.map(p => p.id)),new Set(bundle.trials[trial]))
    assert.ok(pack.G06.every((probe,i) => config.prepared.G06[i] === probe))
    assert.equal(config.prepared.G07,pack.G07)
    assert.equal(config.prepared.G02,pack.G02)
  }
  const control = prior.control
  assert.deepEqual(bundle.control,control)
  const legacy = expanded.genusOverrides.find(r => r.genus === 'Terpsiphone')
  const original = read(out+'prompts.json')
  assert.equal(bundle.vectors[legacy.expectedPrompt].vector,original[legacy.expectedPrompt].vector)
  const { prepareAdaptive } = await load('infrastructure/adaptive')
  const description = await prepareAdaptive({ ...control, genusOverrides: [...control.genusOverrides,legacy] },
    pack, async prompts => prompts.map(text => ({ tokens: original[text].tokens, vector: vector(original[text].vector) })))
  const methods = { Adaptive: control, 'Adaptive+description': description, 'manual-only': manual,
    'priority-expanded': expanded }
  const cases = []
  let checked = 0
  for (const q of rows) {
    const image = vector(q.image)
    const methodKey = 'R11 priority-expanded'
    const ui = taxonomicRows(image,pack,control,[methodKey],expanded)
    for (const [method, config] of Object.entries(methods)) {
      const result = adaptiveRanking(image,pack,config)
      for (const [level, field] of [['family','families'],['genus','genera']]) {
        const list = result[field]
        assert.equal(list.length, level === 'family' ? 93 : 352)
        if (config === expanded) {
          assert.deepEqual(orderRows(ui[field],methodKey).map(r => [r.name,r.values[methodKey].score]),
            list.map(hit => [level === 'family' ? hit.family : hit.name,hit.score]))
        }
        for (const k of [1,2,3]) {
          const row = measure(q,method,level,list,k)
          if (method.startsWith('Adaptive') && k !== 2) {
            assert.deepEqual(row,baseline.get(key(row)))
            checked++
          }
          cases.push(row)
        }
      }
    }
  }
  assert.equal(checked,baseline.size)
  writeFileSync(destination+'cases.json',JSON.stringify({ info, source:bundle.source, checked, cases }))
  console.log(cases.length, 'cases,', checked, 'R10 checks passed')
} finally {
  await server.close()
}
