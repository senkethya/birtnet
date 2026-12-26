import { expect, test, vi } from 'vitest'
import { adaptivePrompt, prepareAdaptive } from '../src/infrastructure/adaptive'
import { candidates, orderRows, taxonomicRows, type Row } from '../src/modules/identification/recognition'
import { scoreMethod, type Adaptive, type Probe } from '../src/modules/identification/v07'
import { backup, capture, parseBoard, csv, markdown } from '../src/infrastructure/scoreboard'

const unit = (x: number) => Float32Array.from([x,Math.sqrt(1-x*x),...Array(766).fill(0)])
const genus: Probe = { id: 'a', name: 'Genus', family: 'Family', prompt: 'frozen, frozen', tokens: 6, vector: unit(.1) }
const probes = { G04: [genus], G02: [genus], G06: [{ ...genus, vector: unit(-.8) }],
  F01: [{ ...genus, id: 'f', name: 'Family', vector: unit(.6) }] }
const config: Adaptive = { version: 'test', familyOverrides: [], genusOverrides: [] }

test('independent columns preserve original scores and expose fusion components', () => {
  const image = unit(1)
  const { families, genera } = taxonomicRows(image, probes, config, ['F01','G04','G08','Adaptive'])
  expect(genera).toHaveLength(1)
  expect(genera[0].values.F01).toBeUndefined()
  for (const method of ['F01','G04','G08'] as const) {
    expect(families[0].values[method].score).toBe(scoreMethod(image,probes,method).families[0].score)
  }
  expect(genera[0].values.G08.g06).toBeCloseTo(-.8)
  expect(genera[0].values.Adaptive.prompt).toBe(genus.prompt)
})

test('explicit ordered profile fields only, genus precedence and tokenizer rejection', async () => {
  const parent = { familyId: 'f', representation: 'G04' as const, groupDescription: ['one',' ', 'two'] }
  expect(adaptivePrompt(parent,genus)).toBe(genus.prompt)
  expect(adaptivePrompt({ ...parent, fields: ['family','commonGroup','groupDescription','genus'] },genus))
    .toBe('Family, one, two, Genus')
  const encode = vi.fn(async () => [{ tokens: 5, vector: unit(.5) }])
  await prepareAdaptive({ ...config, familyOverrides: [parent] }, probes, encode)
  expect(encode).not.toHaveBeenCalled()
  const custom: Adaptive = { ...config, familyOverrides: [parent], genusOverrides: [
    { ...parent, genusId: 'a', genus: 'Genus', fields: ['genus','groupDescription'], groupDescription: ['test'] },
  ] }
  const ready = await prepareAdaptive(custom,probes,encode)
  const scored = taxonomicRows(unit(1),probes,ready,['Adaptive','G04']).genera[0].values
  expect(scored.Adaptive.prompt).toBe('Genus, test')
  expect(scored.G04.prompt).toBe(genus.prompt)
  await expect(prepareAdaptive(custom, probes, async () => [{ tokens: 78, vector: null }])).rejects.toThrow()
})

test('family scope keeps missing scores and B sorting never changes C membership', () => {
  const rows: Row[] = ['a','b','c'].map((id,i) => ({ id, name: id, family: 'Family',
    values: { B: { score: i }, ...(i < 2 ? { C: { score: -i } } : {}) } }))
  expect(orderRows(candidates(rows,'family','Family',1),'C',false).map(r => r.id)).toEqual(['b','a','c'])
  expect(orderRows(candidates(rows,'C','',2),'B').map(r => r.id)).toEqual(['b','a'])
})

test('current optional labels coexist with old snapshots and preserve identity in exports', () => {
  const birds = new Map([['a',{ englishName:'Bird', scientificName:'Genus species', family:'Family' }]])
  const [old] = capture({ experiment:'Trial', speciesId:'a', species:'Bird', target:'group',
    expected:'unknown', appearance:'unknown', notes:'' },'fixture',undefined,[{ prompt:' test ', cosine:.4, tokens:4 }])
  const current = { ...old, revision:'r', id:crypto.randomUUID(), scientificName:'Genus species', genus:'Genus', family:'Family' }
  const unknown = { ...current, id:crypto.randomUUID(), speciesId:'', species:'', scientificName:'', genus:'', family:'', target:'' }
  const parsed = parseBoard(backup([old,current,unknown]),birds)
  expect(parsed[0]).toEqual(old)
  expect(csv(parsed)).toContain('Genus species')
  expect(markdown(parsed)).toContain('Family')
  expect(() => parseBoard(backup([{ ...current, genus:'other' }]),birds)).toThrow()
})
