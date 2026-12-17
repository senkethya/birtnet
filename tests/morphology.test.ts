import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { centroid, loadMorphology, morphologyData, traitRank, variants } from '../src/infrastructure/morphology'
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
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
test.skipIf(!existsSync(folder + 'replay-1/cases.json'))('all six V06 variants match frozen Python scores and P02', async () => {
  const bytes = (path: string) => Uint8Array.from(readFileSync(path)).buffer
  const original = await validateResearch(bytes(out + 'ai-a03-3/private/vectors.json'),
    read('public/local-ai/birds.json').species)
  const file = new Blob([bytes(folder + 'v06.json')])
  await expect(loadMorphology(file, original)).rejects.toThrow()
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
  expect(original.profiles.size).toBe(6)
})
