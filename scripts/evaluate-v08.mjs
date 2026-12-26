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
const dir = root + 'v08/private/'
const out = dir + name
function checked(path, hash, binary = false) {
  const bytes = readFileSync(path)
  const value = binary ? bytes : JSON.parse(bytes)
  assert.equal(createHash('sha256').update(binary ? bytes : JSON.stringify(value)).digest('hex'), hash)
  return value
}
function frozen(path, hash) {
  return JSON.parse(checked(path, hash, true))
}

function outcome(rows, target, families) {
  const order = families ?? [...new Set(rows.map(r => r.family))]
  const kept = families ? rows.filter(r => r.family === families[0]) : rows
  return { family: order[0], winner: kept[0]?.id ?? null, count: kept.length,
    familyRank: order.indexOf(target.family) + 1 || null,
    rank: kept.findIndex(r => r.id === target.id) + 1 || null,
    covered: rows.some(r => r.id === target.id) }
}

function summarize(group, population, cases, method, reference) {
  const labelled = cases.filter(c => c.target)
  const count = fn => labelled.filter(c => fn(c[method], c[reference])).length
  const right = r => r.rank === 1
  const family = r => r.familyRank === 1
  return { group, population, method, reference, n: cases.length,
    family: cases.filter(c => family(c[method])).length,
    familyGain: cases.filter(c => family(c[method]) && !family(c[reference])).length,
    familyLoss: cases.filter(c => !family(c[method]) && family(c[reference])).length,
    labelled: labelled.length, missing: count(r => !r.covered), retained: count(r => !!r.rank),
    top1: count(right), top3: count(r => r.rank && r.rank <= 3), top5: count(r => r.rank && r.rank <= 5),
    corrected: count((r,b) => right(r) && !right(b)), lost: count((r,b) => !right(r) && right(b)),
    empty: cases.filter(c => !c[method].count).length }
}

const server = await createServer({ configFile: false, server: { middlewareMode: true, watch: null },
  appType: 'custom', optimizeDeps: { noDiscovery: true } })
try {
  const load = path => server.ssrLoadModule('/' + path + '.ts')
  const { rankCandidates } = await load('src/modules/identification/service')
  const { characteristicCandidates, rankRetrieval } = await load('src/modules/identification/retrieval')
  const { projectBirds } = await load('scripts/data/directory')
  const { validateResearch, vector } = await load('src/infrastructure/research')
  const { hashes } = await load('src/infrastructure/release')
  const { loadMorphology, morphologyData } = await load('src/infrastructure/morphology')
  const master = checked('public/local-ai/birds.json', hashes['birds.json'])
  const manifest = checked('public/local-ai/embeddings.json', hashes['embeddings.json'])
  const birds = new Map(master.species.map(b => [b.id, b]))
  const matrix = { species: manifest.rows.map(r => birds.get(r.speciesId)),
    vectors: new Float32Array(Uint8Array.from(checked('public/local-ai/text.f32', hashes['text.f32'], true)).buffer) }
  const base = await validateResearch(Uint8Array.from(readFileSync(root + 'ai-a03-3/private/vectors.json')).buffer,
    projectBirds(master))
  const pack = await loadMorphology(new Blob([readFileSync(run + 'v06.json')]), base)
  const { decodeV07 } = await load('src/infrastructure/v07')
  const { decodeV08 } = await load('src/infrastructure/v08')
  const { adaptiveRanking, scoreMethod } = await load('src/modules/identification/v07')
  const old = morphologyData(pack, base, 'B', { mode: 'text', level: 'general', template: 'bareGroup' })
  const v7 = root + 'v07/private/'
  const bytes = path => Uint8Array.from(readFileSync(path)).buffer
  const tax = decodeV07(bytes(v7 + 'v07.json'), JSON.parse(readFileSync(v7 + 'v071/extra.json')))
  const { combined, anatomy, adaptive } = await decodeV08(bytes(dir + 'v08.json'), base)
  const eligible = new Set(JSON.parse(readFileSync('data/occurrence/cambodia.json')).verifiedRecorded)
  const photos = frozen(v7 + 'queries.json', '0222b678b797a8b47040875a877ebcd10894cd0117475842f15893c0b667c5cd')
    .concat(frozen(v7 + 'v071/quails.json', '2111d579c787f65f17a377b7a90af8c0606170453d6ff136158dffa21cca0060'))
  assert.equal(photos.length, 223)
  const cases = [], summary = []
  for (const group of new Set(photos.map(p => p.group))) {
    const previous = JSON.parse(readFileSync(v7 + 'v071/run-3/' + group + '.json'))
    const subset = photos.filter(p => p.group === group)
    assert.deepEqual(subset.map(p => p.sha256), previous.photos)
    for (const [i, { image: encoded, ...photo }] of subset.entries()) {
      const image = vector(encoded)
      const expected = base.byId.get(photo.target) ?? { family: 'Alcedinidae' }
      assert.ok(eligible.has(photo.target) || (group === 'Kingfishers' && !photo.target))
      const b = rankCandidates(image, matrix).map(m => ({ ...m, family: base.byId.get(m.id).family }))
      const rank = data => rankRetrieval(characteristicCandidates(data.profiles, image, eligible, base.byId)).species
      const c = rank(combined), prior = rank(old), control = rank(anatomy)
      assert.deepEqual([b.length, c.length, prior.length], [623,405,28])
      const g = scoreMethod(image, tax, 'G04').families
      assert.deepEqual(g.map(x => [x.family,x.score]), previous.rankings.G04[i].families)
      const a = adaptiveRanking(image, tax, adaptive).families
      assert.equal(a.length, 93)
      for (const population of ['matched','covered405','expanded']) {
        const matched = population === 'matched'
        if (matched && !old.profiles.has(photo.target)) continue
        const covered = population === 'covered405'
        if (covered && !combined.profiles.get(photo.target)?.characteristic) continue
        const restrict = list => matched ? list.filter(r => old.profiles.has(r.id)) :
          covered ? list.filter(r => combined.profiles.get(r.id)?.characteristic) : list
        const candidates = restrict(c)
        if (matched) assert.deepEqual(candidates, prior)
        cases.push({ ...photo, expected: expected.family, population,
          B: outcome(restrict(b), expected), V063: outcome(prior, expected),
          anatomy: outcome(restrict(control), expected), V08: outcome(candidates, expected),
          G04: outcome(candidates, expected, g.map(x => x.family)),
          adaptive: outcome(candidates, expected, a.map(x => x.family)) })
      }
    }
  }
  for (const population of ['matched','covered405','expanded']) {
    const pool = cases.filter(c => c.population === population)
    for (const group of [...new Set(pool.map(c => c.group)), 'total']) {
      const rows = group === 'total' ? pool : pool.filter(c => c.group === group)
      for (const method of ['B','V063','anatomy','V08','G04','adaptive']) {
        if (population !== 'covered405' || method !== 'V063') summary.push(summarize(group, population, rows, method, 'B'))
      }
      if (population !== 'covered405') summary.push(summarize(group, population, rows, 'V08', 'V063'))
      summary.push(summarize(group, population, rows, 'adaptive', 'G04'))
    }
  }
  const families = master.families.map(f => f.scientificName)
  const bias = families.map(family => ({ family, ...Object.fromEntries(['G04','adaptive'].map(method =>
    [method, cases.filter(c => c.population === 'expanded' && c.expected !== family && c[method].family === family).length])) }))
  mkdirSync(out)
  for (const [key, data] of Object.entries({ cases, summary, bias, dataset: combined.characteristics })) {
    writeFileSync(out + '/' + key + '.json', JSON.stringify(data, null, 2), { flag: 'wx' })
  }
  console.table(summary.filter(r => r.group === 'total'))
} finally {
  await server.close()
}
