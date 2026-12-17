import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { compatibleControl, centroid, loadMorphology, morphologyData, traitRank, variants, control, type Probe } from '../src/infrastructure/morphology'
import { validateResearch, vector } from '../src/infrastructure/research'
import { hybridPlan, measure, rerank } from '../src/modules/identification/research'

test('mean retains magnitude and normalized pooling keeps direction', () => {
  const inputs = [Float32Array.of(1, 0), Float32Array.of(0, 1)]
  expect([...centroid(inputs, false)]).toEqual([.5, .5])
  expect(centroid(inputs, true)[0]).toBeCloseTo(Math.SQRT1_2)
  expect(() => centroid([], false)).toThrow()
  expect(() => centroid([inputs[0], Float32Array.of(-1, 0)], true)).toThrow()
})

const out = 'tools/ai/outputs/'
const folder = out + 'v06-1/private/run-3/'
const extended = out + 'v06-3/private/run-1/'
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
test.skipIf(!existsSync(folder + 'replay-1/cases.json'))('V06 anatomy and available bird types match frozen Python scores and P02', async () => {
  const bytes = (path: string) => Uint8Array.from(readFileSync(path)).buffer
  const original = await validateResearch(bytes(out + 'ai-a03-3/private/vectors.json'),
    read('public/local-ai/birds.json').species)
  const file = new Blob([bytes(folder + 'v06.json')])
  const direct = await loadMorphology(file, original)
  expect(compatibleControl(direct, original)).toBeUndefined()
  await expect(loadMorphology(file, { ...original, byId: new Map() })).rejects.toMatchObject({ issue: 'catalogue' })
  for (const [issue, text] of Object.entries({
    json: '{', draft: '{"species":[]}', editor: '{"entries":[]}', version: '{}', checksum: '{"version":"V06.3"}',
  })) await expect(loadMorphology(new Blob([text]), original)).rejects.toMatchObject({ issue })
  const raw = read(folder + 'v06.json')
  const data = read(out + 'v05/run-2/inputs.json')
  const profiles = new Map(original.profiles)
  for (const id of Object.keys(data.baseline)) {
    profiles.set(id, { id, references: profiles.get(id)?.references ?? [], scientificName: '',
      characteristic: vector(data.baseline[id]), descriptions: {} })
  }
  const base = { ...original, profiles, characteristics: { ...original.characteristics, asset: raw.asset, review: raw.source } }
  const pack = await loadMorphology(file, base)
  const plan = hybridPlan('H03', { taxonomy: 1, characteristic: 1, image: 1 })
  const held = read(folder + 'replay-1/cases.json').held
  expect(held).toHaveLength(49)
  for (const method of variants) {
    const view = morphologyData(pack, base, method)
    for (const row of held) {
      const image = vector(data.cases.find((c: { sha256: string }) => c.sha256 === row.sha256).image)
      const matches = Object.keys(row.taxonomy).map(id => ({ id, score: row.taxonomy[id] as number,
        englishName: '', scientificName: '', taxonomyStatus: 'MATCHED' as const, occurrenceStatus: 'RECORDED' as const }))
      const result = rerank(measure(matches, image, view.profiles), 'five', 20, 0, 'maximum', plan, 'P02')
      expect(result.slice(0, 5).map(r => r.id)).toEqual(row.second['P02-' + method].top)
      const expected = traitRank(view, image, row.target)
      expect(expected?.score).toBeCloseTo(row.first[method].correct, 6)
      expect(expected?.rank).toBe(row.first[method].rank)
    }
  }
  if (existsSync(extended + 'replay-1/cases.json')) {
    const newer = await loadMorphology(new Blob([bytes(extended + 'v06.json')]), original)
    expect(compatibleControl(newer, base)).toBe(base)
    const standalone = morphologyData(newer, original, 'B')
    expect(standalone.profiles.size).toBe(28)
    expect(standalone.characteristics.review).toBe(raw.source)
    expect(standalone.profiles).toEqual(morphologyData(newer, base, 'B').profiles)
    expect(newer.rows).toEqual(pack.rows)
    expect(Object.keys(newer.experiments!)).toHaveLength(36)
    expect(Math.max(...Object.values(newer.tokens))).toBeLessThanOrEqual(77)
    const anatomy = morphologyData(pack, base, 'B')
    expect(morphologyData(newer, base, 'B').profiles).toEqual(anatomy.profiles)
    const cases = read(extended + 'replay-1/cases.json').held
    for (const key of Object.keys(newer.experiments!)) {
      const [mode, level, template] = key.split('/')
      const probe = { mode, level, template } as Probe
      const view = morphologyData(newer, original, 'D-pool', probe)
      expect(view.characteristics.version).toBe('V06.3 ' + key)
      for (const row of cases) {
        const image = vector(data.cases.find((c: { sha256: string }) => c.sha256 === row.sha256).image)
        const expected = traitRank(view, image, row.target)
        expect(expected?.score).toBeCloseTo(row.first[key].correct, 6)
        const matches = Object.keys(row.taxonomy).map(id => ({ id, score: row.taxonomy[id] as number,
          englishName: '', scientificName: '', taxonomyStatus: 'MATCHED' as const, occurrenceStatus: 'RECORDED' as const }))
        const result = rerank(measure(matches, image, view.profiles), 'five', 20, 0, 'maximum', plan, 'P02')
        expect(result.slice(0, 5).map(r => r.id)).toEqual(row.second['P02-' + key].top)
      }
    }
    expect(() => morphologyData(pack, base, 'A', { ...control, mode: 'type' })).toThrow()
  }
  expect(original.profiles.size).toBe(6)
}, 30000)
