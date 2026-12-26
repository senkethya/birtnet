// Offline replay shares the browser scorer. Run from the repository root.
import { createServer } from 'vite'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import console from 'node:console'
import { argv } from 'node:process'

const dir = 'tools/ai/outputs/v07/private/'
const run = argv[2]
assert.match(run ?? '', /^[a-z0-9-]+$/i, 'Supply a new run name')
const extended = argv.includes('--v071')
const out = dir + (extended ? 'v071/' : '') + run + '/'
const read = path => JSON.parse(readFileSync(path))
const master = read('public/local-ai/birds.json')
const eligible = new Set(read('data/occurrence/cambodia.json').verifiedRecorded)
const queries = read(dir + 'queries.json')
if (extended) queries.push(...read(dir + 'v071/quails.json'))
const index = rows => new Map(rows.map(x => [x.id, x]))
const species = index(master.species)
const genera = index(master.genera)
const families = index(master.families)
const familyOf = g => families.get(g.familyId).scientificName
const ids = [...eligible].map(id => species.get(id))
const coverage = master.families.map(f => {
  const catalogueSize = master.species.filter(s => genera.get(s.genusId).familyId === f.id).length
  const members = ids.filter(s => genera.get(s.genusId).familyId === f.id)
  return { family: f.scientificName, ...(extended ? { catalogueSize } : {}), genera: master.genera.filter(g => g.familyId === f.id).length,
    eligibleGenera: new Set(members.map(m => m.genusId)).size, candidates: members.length }
})
const counts = new Map(coverage.map(r => [r.family, r.candidates]))
assert.equal(ids.length, 623)
assert.equal(coverage.length, 93)
const mean = values => values.length ? values.reduce((a,b) => a+b, 0) / values.length : null
function csv(name, rows, fields = Object.keys(rows[0])) {
  const lines = rows.map(row => fields.map(k => '"' + String(row[k] ?? '').replaceAll('"','""') + '"').join(','))
  writeFileSync(out + name + '.csv', [fields.join(','), ...lines].join('\n'), { flag: 'wx' })
}

function evaluate(query, method, ranking, baseline) {
  const { group, photo, target, sha256 } = query
  const bird = species.get(target)
  assert.ok(bird || group === 'Kingfishers' && target === null)
  const genus = bird && genera.get(bird.genusId)
  const expected = genus ? familyOf(genus) : 'Alcedinidae'
  const f = ranking.families
  const winner = f[0]
  const correct = f.find(x => x.family === expected)
  const other = f.find(x => x.family !== expected)
  const g = ranking.genera
  const trueGenus = genus && g.find(x => x.id === genus.id)
  const changes = {}
  if (baseline) {
    if (group === 'Quails') {
      const opposite = expected === 'Turnicidae' ? 'Phasianidae' : 'Turnicidae'
      changes.pairedFamilyMargin = correct.score - f.find(r => r.family === opposite).score
      const rival = genus.scientificName === 'Turnix' ? 'Coturnix' : 'Turnix'
      changes.pairedGenusMargin = trueGenus ? trueGenus.score - g.find(r => r.name === rival).score : null
    }
    const oldRank = baseline.families.find(r => r.family === expected).rank
    const oldGenus = genus && baseline.genera.find(r => r.id === genus.id).rank
    const change = (before, after) => before === 1 && after !== 1 ? 'regression' :
      before !== 1 && after === 1 ? 'correction' : 'unchanged'
    Object.assign(changes, { g04Rank: oldRank, change: change(oldRank, correct.rank),
      g04GenusRank: oldGenus, genusChange: trueGenus ? change(oldGenus, trueGenus.rank) : null,
      expectedWinningGenus: g.length ? correct.name : null })
    for (const k of [1,3,5]) {
      changes['count' + k] = f.slice(0,k).reduce((sum, r) => sum + counts.get(r.family), 0)
      changes['kept' + k] = bird ? Number(eligible.has(target) && correct.rank <= k) : null
    }
  }
  return { group, method, photo, sha256, target, species: bird?.englishName, expected, predicted: winner.family, ...changes,
    rank: correct.rank, score: correct.score, competitor: other.family, competitorScore: other.score,
    margin: correct.score - other.score, winnerMargin: winner.score - f[1].score,
    familyTie: winner.score === f[1].score, candidates: counts.get(winner.family),
    retained: bird ? Number(eligible.has(target) && correct.rank === 1) : null,
    expectedGenus: genus?.scientificName, predictedGenus: g[0]?.name, genusRank: trueGenus?.rank,
    genusTie: g.length ? g[0].score === g[1].score : null }
}

function summarize(rows) {
  const hit = (key,k) => rows.filter(r => r[key] <= k && r[key] != null).length
  const metrics = {}
  if (extended) {
    const valid = rows.filter(r => r.genusRank)
    Object.assign(metrics, { familyMRR: mean(rows.map(r => 1/r.rank)), genusMRR: mean(valid.map(r => 1/r.genusRank)),
      minimumMargin: Math.min(...rows.map(r => r.margin)),
      corrections: rows.filter(r => r.change === 'correction').length,
      regressions: rows.filter(r => r.change === 'regression').length,
      genusCorrections: valid.length ? valid.filter(r => r.genusChange === 'correction').length : null,
      genusRegressions: valid.length ? valid.filter(r => r.genusChange === 'regression').length : null })
    for (const k of [1,3,5]) {
      metrics['genusAccuracy' + k] = mean(valid.map(r => Number(r.genusRank <= k)))
      metrics['retention' + k] = mean(rows.map(r => r['kept' + k]).filter(x => x !== null))
      metrics['meanCandidates' + k] = mean(rows.map(r => r['count' + k]))
    }
  }
  return { n: rows.length, ...metrics, top1: hit('rank',1), top3: hit('rank',3), top5: hit('rank',5),
    accuracy: hit('rank',1)/rows.length, accuracy3: hit('rank',3)/rows.length, accuracy5: hit('rank',5)/rows.length,
    meanScore: mean(rows.map(r => r.score)), meanMargin: mean(rows.map(r => r.margin)),
    genusN: rows.filter(r => r.genusRank).length, genus1: hit('genusRank',1), genus3: hit('genusRank',3),
    genus5: hit('genusRank',5), genusAccuracy: mean(rows.filter(r => r.genusRank).map(r => Number(r.genusRank === 1))),
    retained: mean(rows.map(r => r.retained).filter(v => v !== null)),
    meanCandidates: mean(rows.map(r => r.candidates)), familyTies: rows.filter(r => r.familyTie).length,
    genusTies: rows.filter(r => r.genusTie).length }
}

const server = await createServer({ configFile: false, server: { middlewareMode: true, watch: null },
  appType: 'custom', optimizeDeps: { noDiscovery: true } })
try {
  const { scoreMethod, methods, allMethods } = await server.ssrLoadModule('/src/modules/identification/v07.ts')
  const { decodeV07 } = await server.ssrLoadModule('/src/infrastructure/v07.ts')
  const { vector } = await server.ssrLoadModule('/src/infrastructure/research.ts')
  const extra = extended ? read(dir + 'v071/extra.json') : undefined
  const pack = decodeV07(Uint8Array.from(readFileSync(dir + 'v07.json')).buffer, extra)
  const variants = extended ? allMethods : methods
  const summary = [], cases = [], byFamily = [], bySpecies = [], confusion = [], bias = []
  mkdirSync(out)
  const overlaps = queries.filter(q => queries.some(p => p !== q && q.sha256 === p.sha256))
  if (extended) {
    const inventory = queries.map(({ group, photo, sha256, target }) => ({
      group, photo, sha256, target, species: species.get(target)?.englishName,
      label: target ? 'species' : group === 'Kingfishers' ? 'family only' : 'unlabelled',
      overlap: overlaps.some(q => q.sha256 === sha256),
    }))
    csv('inventory', inventory)
    csv('unlabelled', inventory.filter(r => r.label === 'unlabelled'), Object.keys(inventory[0]))
    writeFileSync(out + 'encoding.json', JSON.stringify(extra.stats, null, 2))
  }
  if (overlaps.length) csv('overlaps', overlaps.map(({ group, photo, sha256 }) => ({ group, photo, sha256 })))
  csv('coverage', coverage)
  csv('prompts', variants.flatMap(method => (method === 'G08' ? ['G02','G06'] : [method]).flatMap(component =>
    pack[component].map(({ name, family, prompt, tokens }) =>
      ({ method, ...(extended ? { component } : {}), name, family, prompt, tokens })))))
  for (const [group, photos] of Object.entries(Object.groupBy(queries, q => q.group))) {
    const images = photos.map(q => vector(q.image))
    const rankings = {}
    const baseline = extended ? images.map(image => scoreMethod(image, pack, 'G04')) : undefined
    for (const method of variants) {
      const results = baseline && method === 'G04' ? baseline : images.map(image => scoreMethod(image, pack, method))
      rankings[method] = results.map(({ families, genera }) => ({
        families: families.map(r => [r.family,r.score]), genera: genera.map(r => [r.name,r.score]),
      }))
      const rows = results.flatMap((result,i) => photos[i].target || group === 'Kingfishers'
        ? [evaluate(photos[i], method, result, baseline?.[i])] : [])
      if (!rows.length) continue
      cases.push(...rows)
      summary.push({ group, method, ...summarize(rows) })
      for (const [expected, subset] of Object.entries(Object.groupBy(rows, r => r.expected))) {
        byFamily.push({ group, method, expected, ...summarize(subset) })
        const matrix = { group, method, expected }
        for (const { family } of coverage) matrix[family] = subset.filter(r => r.predicted === family).length
        confusion.push(matrix)
      }
      for (const [name, subset] of Object.entries(Object.groupBy(rows.filter(r => r.species), r => r.species))) {
        bySpecies.push({ group, method, species: name, family: subset[0].expected, ...summarize(subset) })
      }
      for (const { family, genera, eligibleGenera, candidates, catalogueSize } of coverage) {
        const negatives = rows.filter(r => r.expected !== family)
        const falseWins = negatives.filter(r => r.predicted === family).length
        bias.push({ group, method, family, genera, ...(extended ? { eligibleGenera, candidates, catalogueSize } : {}), negatives: negatives.length, falseWins,
          falseRate: negatives.length ? falseWins / negatives.length : null,
          exchangeableShare: method.startsWith('G') ? genera/352 : 1/93 })
      }
    }
    if (extended && group !== 'Quails') {
      const previous = read(dir + 'run-1/' + group + '.json')
      assert.deepEqual(photos.map(q => q.sha256), previous.photos)
      for (const key of methods) assert.deepEqual(rankings[key], previous.rankings[key])
    }
    writeFileSync(out + group + '.json', JSON.stringify({ photos: photos.map(q => q.sha256), rankings }))
  }
  for (const [name, rows] of Object.entries({ summary, cases, byFamily, bySpecies, confusion, bias })) csv(name, rows)
  writeFileSync(out + 'summary.json', JSON.stringify(summary, null, 2))
  if (extended) {
    writeFileSync(out + 'cases.json', JSON.stringify(cases, null, 2))
    csv('failures', cases.filter(row => row.rank !== 1 || row.genusRank > 1), Object.keys(cases[0]))
    csv('quail-pairs', cases.filter(r => r.group === 'Quails'))
    const bins = []
    for (const field of ['catalogueSize', 'genera']) {
      const bands = field === 'genera' ? [1,5,352] : [3,10,711]
      const groups = Object.groupBy(bias, r => [r.group,r.method,bands.findIndex(n => r[field] <= n)].join('/'))
      for (const [key, rows] of Object.entries(groups)) {
        const [group, method, band] = key.split('/')
        const negatives = rows.reduce((n,r) => n + r.negatives, 0)
        const falseWins = rows.reduce((n,r) => n + r.falseWins, 0)
        bins.push({ group, method, field, lower: (bands[Number(band)-1] ?? 0)+1, upper: bands[Number(band)],
          families: rows.length, negatives, falseWins, rate: negatives ? falseWins/negatives : null })
      }
    }
    csv('bias-bands', bins)
    csv('quail-confusion', confusion.filter(row => row.group === 'Quails').map(row => ({
      method: row.method, expected: row.expected, Phasianidae: row.Phasianidae, Turnicidae: row.Turnicidae,
      other: coverage.reduce((n, f) => n + (['Phasianidae','Turnicidae'].includes(f.family) ? 0 : row[f.family]), 0),
    })))
  }
  console.log(out, cases.length, 'case-method pairs')
} finally {
  await server.close()
}
