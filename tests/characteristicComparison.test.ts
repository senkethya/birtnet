import { expect, test } from 'vitest'
import { comparison, formatScore, markdown, type Context } from '../src/infrastructure/characteristicComparison'
import { hybridPlan, rerank, type Scores } from '../src/modules/identification/research'
import type { Bird } from '../src/modules/bird/catalogue'

function fixture(): Context {
  const birds: Bird[] = ['A', 'B', 'C', 'D'].map(id => ({
    id, englishName: id, scientificName: 'Test ' + id, gallery: [], order: '', family: '',
    historicalScientific: [], overview: {}, khmerAlternatives: [], aliases: [], sequence: 0, occurrence: 'RECORDED',
  }))
  const scores: Scores = [0, null, -.4].map((characteristic, i) => ({
    id: birds[i].id, taxonomy: .75 - i / 4, original: i + 1, characteristic,
    analysis: null, fiveAnalysis: null, reference: i === 0 ? 0 : null, referenceId: null, covered: i !== 1,
  }))
  const plan = hybridPlan('H03', { taxonomy: 1, image: 1, characteristic: 1 })
  const rows = rerank(scores, 'reference', 2, 0, 'maximum', plan, 'P02')
  const characteristics = { version: 'original', checksum: '', asset: '', review: 'pinned' }
  return {
    image: Float32Array.of(1), method: 'H03', retrieval: 2, references: 'one', diagnosticReferences: false,
    rows, scores, data: { profiles: new Map(), birds, byId: new Map(birds.map(b => [b.id, b])), characteristics,
      meta: { version: '', selection: '', model: '', revision: '', encoder: '', embeddings: '', master: '',
        dataset: '', split: '', checksum: '' } },
  }
}

test('zero and missing evidence stay distinct, including Markdown', () => {
  const ctx = fixture()
  const report = comparison(ctx, 'A', 'B')
  expect(report.expected.reference).toBe(0)
  expect(report.expected.hybrid).toBe(ctx.rows.find(row => row.id === 'A')!.combined)
  expect(report.differences.find(d => d.name === 'Characteristic')).toEqual({
    name: 'Characteristic', a: 0, b: null, delta: null,
  })
  expect(markdown(report)).toContain('| Characteristic | 0.000000 | — | — |')
  expect(formatScore(-.2)).toBe('-0.200000')
})

test('outsiders retain raw evidence without a made-up hybrid result or a changed ranking', () => {
  const ctx = fixture()
  const original = structuredClone(ctx.rows)
  const report = comparison(ctx, 'C', 'A')
  expect(report.expected).toMatchObject({ status: 'diagnostic', characteristic: -.4, hybrid: null, originalRank: 3 })
  expect(report.differences[0].delta).toBe(-.5)
  expect(report.differences[1].delta).toBe(-.4)
  expect(comparison(ctx, 'D', 'B').expected).toMatchObject({ status: 'excluded', taxonomy: null, hybrid: null })
  expect(ctx.rows).toEqual(original)
})

test('source and encoded prompts are bound to the reviewed revision', () => {
  const ctx = fixture()
  ctx.archive = { pinned: { A: { descriptions: { male: ['Example'] }, prompts: { male: [{ text: 'Example', tokens: 3 }] } } } }
  const report = comparison(ctx, 'A', 'A')
  expect(report.expected.active).toEqual([{ text: 'Example', appearance: 'male', tokens: 3 }])
  expect(report.differences[0].delta).toBe(0)
  ctx.data.characteristics.review = 'different'
  expect(comparison(ctx, 'A', 'B').expected.active).toEqual([])
  expect(JSON.stringify(report)).not.toContain('image')
})
