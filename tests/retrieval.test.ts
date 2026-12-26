import { expect, test } from 'vitest'
import { rankRetrieval, retrieval } from '../src/modules/identification/retrieval'

const scores = Array.from({ length: 25 }, (_, i) => ({
  id: String(i), taxonomy: 1 - i / 25, characteristic: i === 0 ? null : (i - 5) / 25,
}))
const birds = new Map(scores.map(({ id }, i) => [id, { family: i % 2 ? 'A' : 'B' }]))

test('the last taxonomy candidate wins independently, negative and zero evidence remain covered', () => {
  const { traits, matched, full } = retrieval(scores, birds, { id: '24', family: 'B' })
  expect(traits.metrics?.rank).toBe(1)
  expect(matched.metrics?.rank).toBe(24)
  expect(full.metrics?.rank).toBe(25)
  expect(traits.species.map(s => s.id).sort()).toEqual(matched.species.map(s => s.id).sort())
  expect(traits.species).toHaveLength(24)
  expect(traits.species.at(-1)?.score).toBeLessThan(0)
  expect(traits.species.some(s => s.score === 0)).toBe(true)
  expect(traits.families[0]).toMatchObject({ family: 'B', maximum: 19 / 25, count: 12, top: [3, 5, 10] })
  expect(traits.families[0].ids).toEqual(traits.species.filter(s => s.family === 'B').map(s => s.id))
  expect(traits.metrics?.at[2]).toMatchObject({ k: 5, purity: .6, familyHit: 1, recall: 1 })
})

test('first family member position and family rank differ, ties expose recall bounds', () => {
  const result = rankRetrieval(['A','A','B','B'].map((family,i) => ({
    id: String(i), family, score: i < 2 ? .8 : .6,
  })), { id: '3', family: 'B' })
  expect(result.metrics).toMatchObject({ first: 3, familyRank: 2, familyAccuracy: 0, best: 3, worst: 4 })
  expect(result.metrics?.at[1]).toMatchObject({ recall: 0, certain: 0, possible: 1, familyHit: 1, purity: 1 / 3 })
  expect(result.metrics?.at[2].purity).toBe(.5)
})

test('uncovered targets are not scored as misses and missing families stay unavailable', () => {
  const { traits, full } = retrieval(scores, birds, { id: '0', family: 'B' })
  expect(traits.metrics?.at[0]).toMatchObject({ recall: null, familyHit: 1 })
  expect(full.metrics?.at[0].recall).toBe(1)
  const none = rankRetrieval([], { id: '0', family: 'B' })
  expect(none.metrics?.at[0]).toMatchObject({ recall: null, purity: null, familyHit: null })
  expect(none.metrics?.first).toBeNull()
  expect(retrieval(scores, birds).traits.metrics).toBeNull()
  expect(() => retrieval([{ ...scores[0], characteristic: NaN }], birds)).toThrow()
})
