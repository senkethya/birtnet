import { expect, test } from 'vitest'
import { characteristicCandidates, compareRetrieval, retrieval } from '../src/modules/identification/retrieval'
import { candidateMarkdown, columns, initialSort, orderCandidates, selectCandidates, sizes } from '../src/modules/identification/candidateTable'

const scores = Array.from({ length: 26 }, (_, i) => ({
  id: String(i), original: i + 1, taxonomy: 1 - i / 26, characteristic: i === 0 ? null : (i - 5) / 26,
}))
const birds = new Map(scores.map(({ id }) => [id, {
  englishName: 'Bird ' + id, scientificName: 'Example ' + id, family: 'Family ' + Number(id) % 2,
}]))
const ranked = retrieval(scores, birds).traits.species

test('active profiles supply candidates independently of BioCLIP predictions', () => {
  const profiles = new Map([0, 1, 2, 3, 4, 5, 6].map((i) => [String(i), {
    characteristic: [null, new Float32Array([NaN, 0]), new Float32Array([0, 1]),
      new Float32Array([-1, 0]), new Float32Array([1, 0]), new Float32Array([1, 0]), new Float32Array([1])][i],
  }]))
  const candidates = characteristicCandidates(profiles, new Float32Array([1, 0]),
    new Set(['0', '1', '2', '3', '4', '6']), birds)
  const predictions = scores.slice(0, 3)
  const { traits } = compareRetrieval(candidates, predictions, birds)
  const rows = selectCandidates(traits.species, predictions, birds, 'all')
  expect(rows.map(r => [r.id, r.characteristic, r.global])).toEqual([
    ['4', 1, undefined], ['2', 0, 3], ['3', -1, undefined],
  ])
  expect(orderCandidates(rows, { column: 'taxonomy', descending: true }).map(r => r.id)).toEqual(['2','4','3'])
})

test.each(sizes)('characteristics fix membership before BioCLIP ranking and sorting for %s', size => {
  const selected = selectCandidates(ranked, scores, birds, size)
  const count = size === 'all' ? 25 : size
  expect(selected.map(row => row.id)).toEqual(Array.from({ length: count }, (_, i) => String(25 - i)))
  expect(selected[0]).toMatchObject({ rank: 1, global: 26, local: count })
  expect(orderCandidates(selected, initialSort)).toEqual(selected)
  const snapshot = structuredClone(selected)
  for (const column of columns) {
    for (const descending of [true, false]) {
      const rows = orderCandidates(selected, { column, descending })
      expect([...rows].sort((a, b) => a.rank - b.rank)).toEqual(snapshot)
      expect(selected).toEqual(snapshot)
    }
  }
})

test('Markdown preserves BioCLIP view order, original scores, zero and negative evidence', () => {
  const sort = { column: 'taxonomy', descending: true } as const
  const rows = orderCandidates(selectCandidates(ranked, scores, birds, 'all'), sort)
  expect(rows[0].characteristic).toBeLessThan(0)
  expect(rows[4].characteristic).toBe(0)
  const output = candidateMarkdown(rows, 'V06.3 mean/specific/bareGroup', 'all', sort)
  expect(output).toContain('Representation · mean/specific/bareGroup')
  expect(output).toContain('BioCLIP similarity descending')
  expect(output.split('\n').at(-25)).toContain('| 25 | Bird 1')
  expect(output).toContain(String(scores[1].taxonomy))
})
