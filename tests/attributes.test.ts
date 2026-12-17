import { expect, test } from 'vitest'
import { defaults, scoreAttributes, type Probes, type Settings } from '../src/modules/identification/attributes'
import { loadProbes } from '../src/infrastructure/probes'
import type { ResearchData } from '../src/infrastructure/research'

const x = Float32Array.of(1, 0)
const y = Float32Array.of(0, 1)
const pack: Probes = {
  asset: 'fixture', mapping: 'synthetic', version: 'test',
  vectors: { left: x, right: y, opposite: Float32Array.of(-1, 0) },
  pairs: [['left', 'opposite']],
  rows: {
    a: [
      { text: 'left', appearance: 'general', feature: 'c', region: 'h', span: '' },
      { text: 'right', appearance: 'general', feature: 'p', region: 'h', span: '' },
      { text: 'opposite', appearance: 'general', feature: 'b', region: 'b', span: '' },
    ],
  },
}
const weighted: Settings = { ...defaults, mode: 'V05-C' }
test('groups omit absent evidence, keep negative scores and distinguish weighting within a region', () => {
  const result = scoreAttributes(pack, x, defaults)
  expect(result.pairs[0].map(p => p.score)).toEqual([1, -1])
  expect(result.ranking[0].appearances[0].groups.map(g => g.score)).toEqual([1, 0, null, -1])
  expect(result.ranking[0].combined).toBe(0)
  const base = scoreAttributes(pack, x, { ...defaults, mode: 'V05-B' })
  expect(base.ranking).toEqual(scoreAttributes(pack, x, weighted).ranking)
  expect(base.ranking[0].combined).toBe(-.25)
  expect(scoreAttributes(pack, x, { ...weighted, colour: true }).ranking[0].combined).toBe(-.125)
  const weights = { ...weighted.weights, h: 2 }
  expect(scoreAttributes(pack, x, { ...weighted, weights }).ranking[0].combined).toBe(0)
  const absent = scoreAttributes(pack, x, { ...weighted, weights: { ...weights, h: 0, b: 0 } })
  expect(absent.ranking[0]).toMatchObject({ combined: null, rank: null })
})

test('sex-specific branches only inherit general evidence and juvenile stays independent', () => {
  const [first, second, third] = pack.rows.a
  const rows: Probes['rows'] = { a: [first, { ...second, appearance: 'male' },
    { ...third, appearance: 'female' }, { ...third, appearance: 'juvenile' }] }
  const result = scoreAttributes({ ...pack, rows }, x, defaults)
  expect(result.ranking[0].appearances.map(a => [a.appearance, a.combined])).toEqual([
    ['general', 1], ['male', .5], ['female', 0], ['juvenile', -1],
  ])
})

test('reject unpinned input before decoding', async () => {
  await expect(loadProbes(new Blob(['{}']), {} as ResearchData)).rejects.toThrow('Wrong V05 package')
})
