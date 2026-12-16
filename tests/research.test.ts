import { cascade, type Cascade, type Limits } from '../src/modules/identification/cascade'
import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { refinedResearch, validateResearch } from '../src/infrastructure/research'
import { globalScore, type Policy, hybridPlan, type Architecture, aggregate, displayRows, rerank, measure, type Scores } from '../src/modules/identification/research'
import { rank, rankCandidates, type Species } from '../src/modules/identification/service'
import type { Bird } from '../src/modules/bird/catalogue'

const scores: Scores = [0.9, 0.8, 0.7, 0.6, 0.5, 0.4].map((taxonomy, i) => ({
  id: String(i), taxonomy, original: i + 1, covered: i !== 1, referenceId: null, analysis: null, fiveAnalysis: null,
  characteristic: i === 1 ? null : i / 5, reference: i === 1 ? null : -i / 5,
}))

test('only covered slots move, zero is available and a perfect outsider stays outside', () => {
  const rows = rerank(scores, 'characteristic', 5, .75)
  expect(rows.map(r => r.original)).toEqual([5, 2, 4, 3, 1, 6])
  expect(rows[0].combined).toBeCloseTo(.725)
  expect(rows[5].combined).toBe(.4)
  expect(rows[1].characteristic).toBeNull()
  expect(displayRows(rows, 5, 'characteristic', true).map(r => r.original)).toEqual([1, 3, 4, 5, 2])
  for (const method of ['taxonomy', 'reference', 'characteristic'] as const) {
    expect(rerank(scores, method, 6, method === 'characteristic' ? 0 : 1).every(r => !r.movement)).toBe(true)
  }
})

test('three scores distinguish centroid normalization from averaging', () => {
  const q = Float32Array.of(1, 0)
  const refs = [q, Float32Array.of(0, 1), Float32Array.of(0, -1)]
    .map((vector, index) => ({ vector, index, referenceId: String(index) }))
  const result = aggregate(q, refs)
  expect(result.prototype).toBeCloseTo(1)
  expect(result.maximum).toBe(1)
  expect(result.mean).toBeCloseTo(1 / 3)
  const five = aggregate(q, [...refs, refs[0], refs[1]])
  expect(five.mean).toBeCloseTo(.4)
  expect(five.maximum).toBe(1)
  expect(five.prototype).toBeCloseTo(2 / Math.sqrt(5))
  expect(() => aggregate(q, refs.slice(1))).toThrow()
})

const folder = 'tools/ai/outputs/ai-a03-3/'
const asset = folder + 'private/vectors.json'
function json(path: string) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

test.skipIf(!existsSync(asset))('frozen Python parity across 49 photos and 37 configurations', async () => {
  const master = json('public/local-ai/birds.json')
  const manifest = json('public/local-ai/embeddings.json')
  const birds = new Map<string, Species>(master.species.map((b: Species) => [b.id, b]))
  const species = manifest.rows.map((r: { speciesId: string }) => birds.get(r.speciesId)!)
  const vectors = new Float32Array(Uint8Array.from(readFileSync('public/local-ai/text.f32')).buffer)
  const bytes = Uint8Array.from(readFileSync(asset)).buffer
  const { profiles } = await validateResearch(bytes, master.species as Bird[])
  new Uint8Array(bytes)[0] ^= 1
  await expect(validateResearch(bytes, master.species)).rejects.toThrow()
  const fixtures = json(folder + 'private/queries.json')
  const cases = json(folder + 'run-1/cases.json').cases
  expect(cases.length).toBe(49)
  for (const c of cases) {
    const image = new Float32Array(Uint8Array.from(Buffer.from(fixtures[c.photo.sha256], 'base64')).buffer)
    const matches = rankCandidates(image, { species, vectors })
    expect(matches).toHaveLength(623)
    expect(rank(image, { species, vectors })).toEqual(matches.slice(0, 5))
    const base = measure(matches, image, profiles)
    expect(base.map(r => r.id)).toEqual(c.order)
    for (const r of base.filter(r => r.covered)) {
      expect(r.reference).toBeCloseTo(c.diagnostic[r.id], 7)
      if (r.original <= 10) expect(r.characteristic).toBeCloseTo(c.evidence.characteristic[r.id], 7)
    }
    for (const shot of ['three', 'five'] as const) {
      const prefix = shot === 'five' ? 'five-' : ''
      for (const method of ['prototype', 'maximum', 'mean'] as const) {
        for (const weight of [10, 25, 50, 75, 100]) {
          const rows = rerank(base, shot, 10, weight / 100, method)
          const saved = c.results[prefix + method + '-' + weight]
          expect(rows.map(r => r.id)).toEqual([...saved.final, ...c.order.slice(10)])
          for (const r of rows.filter(r => r.covered)) {
            expect(r[shot]).toBeCloseTo(c[shot][r.id][method], 10)
            if (r.shortlist) expect(r.combined).toBeCloseTo(saved.combined[r.id], 10)
          }
        }
      }
    }
    for (const [i, label] of ['baseline', 'V02', 'E01', 'E02', 'E03', 'E04', 'E05'].entries()) {
      const rows = rerank(base, i === 0 ? 'taxonomy' : i === 1 ? 'characteristic' : 'reference',
        10, [0, .5, .1, .25, .5, .75, 1][i])
      const saved = c.results[label]
      expect(rows.map(r => r.id)).toEqual([...saved.final, ...c.order.slice(10)])
      for (const row of rows.slice(0, 10)) expect(row.combined).toBeCloseTo(saved.combined[row.id], 7)
    }
  }
})

test('hybrid layers retain all slots and expose effective evidence', () => {
  const w = { taxonomy: 0, characteristic: .5, image: .5 }
  const plan = hybridPlan('H01', w)
  expect(plan.effective).toEqual({ taxonomy: .25, characteristic: .25, image: .5 })
  expect(hybridPlan('H02', w).effective).toEqual({ taxonomy: .25, characteristic: .5, image: .25 })
  const rows = rerank(scores, 'reference', 5, 0, 'maximum', plan)
  expect(rows.map(r => r.original)).toEqual([1, 2, 3, 4, 5, 6])
  expect(rows.map(r => r.intermediateRank)).toEqual([5, 2, 4, 3, 1, 6])
  expect(rows[1].contributions).toBeNull()
  expect(rows[5].contributions).toBeNull()
  expect(() => hybridPlan('H03', { ...w, characteristic: 0, image: 0 })).toThrow()
})

const hybridFile = 'tools/ai/outputs/ai-a04-1/run-1/cases.json'
test.skipIf(!existsSync(hybridFile) || !existsSync(asset))('Python hybrid parity including joint controls', async () => {
  const { profiles } = await validateResearch(Uint8Array.from(readFileSync(asset)).buffer, json('public/local-ai/birds.json').species)
  const fixtures = json(folder + 'private/queries.json')
  const { cases, configs } = json(hybridFile)
  expect(cases.length).toBe(49)
  expect(Object.keys(configs)).toHaveLength(44)
  for (const c of cases) {
    const image = new Float32Array(Uint8Array.from(Buffer.from(fixtures[c.sha256], 'base64')).buffer)
    const base = measure(c.order.map((id: string) => ({ id, score: c.taxonomy[id] })), image, profiles)
    for (const label of Object.keys(configs)) {
      const config = configs[label]
      const [b, t, r] = config.weights
      const plan = hybridPlan(config.order as Architecture, config.order === 'H03'
        ? { taxonomy: b, characteristic: t, image: r } : { taxonomy: 0, characteristic: config.c, image: config.r })
      const rows = rerank(base, 'five', 10, 0, 'maximum', plan)
      const saved = c.results[label]
      expect(rows.slice(0, 10).map(row => row.id)).toEqual(saved.final)
      expect(rows.slice(10).every(row => row.enhanced === row.original && row.combined === row.taxonomy)).toBe(true)
      for (const row of rows.slice(0, 10)) {
        expect(row.combined).toBeCloseTo(saved.combined[row.id], 12)
        if (saved.middle) {
          expect(row.intermediateRank).toBe(saved.middle.final.indexOf(row.id) + 1)
          expect(row.intermediate).toBeCloseTo(saved.middle.combined[row.id], 12)
        } else expect(row.intermediateRank).toBeNull()
      }
    }
  }
}, 30000)

test('available weights, points, zero, missing and negative evidence remain distinct', () => {
  const w = { taxonomy: .5, characteristic: .25, image: .25 }
  expect(globalScore('P02', w, .6, null, null, null, null).combined).toBe(.6)
  expect(globalScore('P02', w, .6, 0, null, null, null).combined).toBeCloseTo(.4)
  expect(globalScore('P03', w, .6, -.2, null, null, null).combined).toBe(25)
  expect(globalScore('P04', w, .6, 0, .9, .4, null).combined).toBeCloseTo(.5)
  const plan = hybridPlan('H03', w)
  const relative = rerank(scores, 'reference', 2, 0, 'maximum', plan, 'P04')
  expect(relative[0].combined).toBe(.9)
  const tied = scores.slice(0, 5).map(r => r.covered
    ? { ...r, taxonomy: .5, reference: .5, characteristic: .5 } : { ...r, taxonomy: .5 })
  const ties = rerank(tied,
    'reference', 4, 0, 'maximum', plan, 'P02')
  const promoted = rerank(tied, 'reference', 4, 0, 'maximum', plan, 'P03')
  expect(promoted.map(r => r.original)).toEqual([1, 3, 4, 2, 5])
  expect(promoted[3].displaced).toBe(true)
  expect(promoted[3].availableWeight).toBe(.5)
  expect(ties.map(r => r.original)).toEqual([1, 2, 3, 4, 5])
})

const globalFile = 'tools/ai/outputs/ai-a04-2/run-1/cases.json'
test.skipIf(!existsSync(globalFile))('both populations match Python scores, ranks and displacements', () => {
  const { populations, configs } = json(globalFile)
  expect(populations.A).toHaveLength(49)
  expect(populations.B).toHaveLength(111)
  const cases = [...populations.A, ...populations.B]
  expect(new Set(cases.map(c => c.sha256)).size).toBe(160)
  expect(configs).toHaveLength(18)
  for (const c of cases) {
    const base: Scores = c.order.map((id: string, i: number) => ({
      id, original: i + 1, taxonomy: c.taxonomy[id], characteristic: c.characteristic[id] ?? null,
      covered: id in c.reference, reference: null, referenceId: null, analysis: null,
      fiveAnalysis: id in c.reference ? { individual: [], maximum: c.reference[id], mean: 0, prototype: 0 } : null,
    }))
    for (const k of [10, 20]) for (const [label, policy, [taxonomy, characteristic, image]] of configs) {
      const plan = hybridPlan('H03', { taxonomy, characteristic, image })
      const result = rerank(base, 'five', k, 0, 'maximum', plan, policy as Policy, characteristic)
      const saved = c.results[k + '-' + label]
      expect(result.slice(0, k).map(r => r.id)).toEqual(saved.final)
      expect(result.filter(r => r.displaced).map(r => r.id)).toEqual(saved.displaced)
      expect(result.slice(k).every(r => r.original === r.enhanced && r.combined === r.taxonomy)).toBe(true)
      for (const r of result.slice(0, k)) expect(r.combined).toBeCloseTo(saved.scores[r.id], 12)
    }
  }
}, 60000)

test('independent retention keeps missing slots but can eliminate measured zero', () => {
  const rows = rerank(scores, 'reference', 4, 0)
  const result = cascade(rows, 'C02', [4, 1, 1])
  expect(result.traces['0'].second?.score).toBe(0)
  expect(result.traces['0'].reason).toBe('middleCut')
  expect(result.traces['0'].third).toBeNull()
  expect(result.traces['1'].second?.score).toBeNull()
  expect(result.actual).toEqual([4, 2, 2])
  expect(result.traces['4'].reason).toBe('retrievalCut')
  expect(() => cascade(rows, 'C01', [4, 5, 1])).toThrow()
  const tied = cascade(rows.map(r => ({ ...r, imageScore: .5 })), 'C01', [4, 2, 1])
  expect(tied.populations[1]).toEqual(['0', '1'])
})

const cascadeFile = 'tools/ai/outputs/ai-a04-3/run-2/cases.json'
test.skipIf(!existsSync(cascadeFile) || !existsSync(globalFile))('cascade parity for both frozen populations and controls', () => {
  const source = json(globalFile)
  const saved = json(cascadeFile)
  for (const group of ['A', 'B']) for (const [index, c] of source.populations[group].entries()) {
    const record = saved.populations[group][index]
    expect([record.sha256, record.target]).toEqual([c.sha256, c.target])
    const rows = rerank(c.order.map((id: string, i: number) => ({
      id, original: i + 1, taxonomy: c.taxonomy[id], characteristic: c.characteristic[id] ?? null,
      covered: id in c.reference, reference: c.reference[id] ?? null, referenceId: null, analysis: null, fiveAnalysis: null,
    })), 'reference', 20, 0)
    const keys = Object.keys(record.results).filter(key => key.startsWith('C'))
    expect(keys).toHaveLength(36)
    for (const key of keys) {
      const [mode, config, end] = key.split('-')
      const k = Number(config.slice(1))
      const limits: Limits = saved.filters[config] ?? [k, k, Number(end)]
      const run = cascade(rows, mode as Cascade, limits)
      const expected = record.results[key]
      expect(run.populations[0]).toEqual(c.order.slice(0, limits[0]))
      expect(run.actual).toEqual(expected.counts)
      expect(run.traces[c.target].finalRank).toBe(expected.rank)
      expect(run.eliminated.length).toBe(623 - expected.counts[2])
      for (const stage of ['second', 'third'] as const) {
        const step = expected[stage]
        expect(run.populations[stage === 'second' ? 1 : 2]).toEqual(step.kept)
        for (const [i, id] of step.ranked.entries()) {
          const actual = run.traces[id][stage]!
          if (actual.rank !== i + 1 || actual.kept !== step.kept.includes(id)) throw Error(key + ' rank mismatch')
          if (id in step.scores) {
            if (actual.score === null || Math.abs(actual.score - step.scores[id]) > 1e-12) throw Error(key + ' score mismatch')
          } else if (actual.score !== null) throw Error(key + ' missing evidence')
          if (stage === 'second' && !actual.kept && run.traces[id].third) throw Error(key + ' re-entry')
        }
      }
    }
  }
}, 60000)

const precision = 'tools/ai/outputs/ai-a06-1/run-1/'
const overlay = precision + 'private/kingfishers.json'
test.skipIf(!existsSync(overlay) || !existsSync(precision + 'replay-2/cases.json'))(
  'both V02 datasets match the frozen Python replay with identical references and pitta profiles', async () => {
    const original = await validateResearch(Uint8Array.from(readFileSync(asset)).buffer, json('public/local-ai/birds.json').species)
    const bytes = Uint8Array.from(readFileSync(overlay))
    const refined = await refinedResearch(original, bytes.buffer)
    bytes[0] ^= 1
    await expect(refinedResearch(original, bytes.buffer)).rejects.toThrow()
    expect(refined.characteristics.version).toBe('Refined Kingfishers V1')
    for (const [id, profile] of original.profiles) {
      const update = refined.profiles.get(id)!
      expect(update.references).toBe(profile.references)
      if (original.byId.get(id)!.englishName.endsWith('Kingfisher')) {
        expect(update.characteristic).not.toEqual(profile.characteristic)
      } else expect(update).toBe(profile)
    }
    const frozen = json(globalFile).populations
    const cases = json(precision + 'replay-2/cases.json').populations
    const cache = json(precision + 'replay-2/private/queries.json')
    const plan = hybridPlan('H03', { taxonomy: 1, characteristic: 1, image: 1 })
    for (const group of ['A', 'B']) for (const [i, c] of frozen[group].entries()) {
      const record = cases[group][i]
      expect(record.sha256).toBe(c.sha256)
      const image = new Float32Array(Uint8Array.from(Buffer.from(cache[c.sha256], 'base64')).buffer)
      for (const [version, bundle] of Object.entries({ original, refined })) {
        const expected = record[version]
        const scores = measure(c.order.map((id: string) => ({ id, score: c.taxonomy[id] })), image, bundle.profiles)
        const covered = scores.filter(r => r.covered)
        for (const r of covered) expect(r.characteristic).toBeCloseTo(expected.traits[r.id], 12)
        expect(covered.sort((a, b) => b.characteristic! - a.characteristic!).map(r => r.id)).toEqual(expected.results.C.head)
        for (const pct of [25, 50, 75, 100]) {
          const head = rerank(scores, 'characteristic', 10, pct / 100).slice(0, 10)
          expect(head.map(r => r.id)).toEqual(expected.results[pct].head)
        }
        const global = rerank(scores, 'five', 20, 0, 'maximum', plan, 'P02').slice(0, 20)
        expect(global.map(r => r.id)).toEqual(expected.results.P02.head)
        for (const r of global) expect(r.combined).toBeCloseTo(expected.globalScores[r.id], 12)
        const run = cascade(rerank(scores, 'five', 20, 0, 'maximum'), 'C03', [20, 5, 2])
        expect(run.populations[1]).toEqual(expected.stages.second.kept)
        expect(run.populations[2]).toEqual(expected.results.C03.head)
        expect(run.traces[c.target].finalRank).toBe(expected.results.C03.rank)
      }
    }
  }, 60000)
