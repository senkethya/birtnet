import { expect, test } from 'vitest'
import { promptEvidence } from '../src/app/promptEvidence'
import { taxonomicRows } from '../src/modules/identification/recognition'
import type { Summary } from '../src/modules/identification/pipeline'
import type { Probe } from '../src/modules/identification/v07'

const vector = (x: number) => Float32Array.from([x, Math.sqrt(1-x*x), ...Array(766).fill(0)])
const image = vector(1)
function probe(name: string, prompt: string, x: number): Probe {
  return { id: name, name, family: 'Family', prompt, tokens: 7, vector: vector(x) }
}
const pack = {
  F01: [probe('Family', 'direct family text', .3)],
  G04: [probe('A', 'a, a, unmodified', .9), probe('B', 'b', .1)],
  G02: [probe('A', 'a2', .9), probe('B', '  B2  ', .7)],
  G06: [probe('B', 'B6', .8), probe('A', 'a6', -.7)],
}
const summary: Summary = { method: 'G08', level: 'family', top: null, active: true, correct: null, status: null }

test('family inspection uses the highest composite genus, even when the expected genus differs', () => {
  const { families, genera } = taxonomicRows(image, pack, undefined, ['F01','G08'])
  const family = promptEvidence(families, summary, 'Family')
  expect(family?.genus).toBe('B')
  expect(family?.prompts.map(p => [p.label,p.text])).toEqual([['G02','  B2  '],['G06','B6']])
  expect(family?.prompts[0].score).toBeCloseTo(.7)
  expect(family?.prompts[1].score).toBeCloseTo(.8)
  expect(promptEvidence(genera, { ...summary, level: 'genus' }, 'A')?.prompts.map(p=>p.text))
    .toEqual(['a2','a6'])
  const direct = promptEvidence(families, { ...summary, method: 'F01' }, 'Family')
  expect(direct?.genus).toBeUndefined()
  expect(direct?.prompts[0].text).toBe('direct family text')
  expect(promptEvidence(families, summary, 'Unknown')).toBeUndefined()
})

test('inspection reads the actual adaptive override and exact fallback prompt', () => {
  const config = { version: 'test', familyOverrides: [], genusOverrides: [
    { genusId: 'B', genus: 'B', familyId: 'Family', representation: 'G06' as const },
  ] }
  const { genera } = taxonomicRows(image, pack, config, ['Adaptive','G04'])
  const row = { ...summary, level: 'genus' as const, method: 'Adaptive' }
  expect(promptEvidence(genera,row,'B')?.prompts[0]).toMatchObject({ label: 'G06', text: 'B6' })
  expect(promptEvidence(genera,row,'A')?.prompts[0]).toMatchObject({ label: 'G04', text: 'a, a, unmodified' })
  expect(promptEvidence(genera,{ ...row, method: 'G04' },'B')?.prompts[0].text).toBe('b')
})
