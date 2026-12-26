import { expect, test } from 'vitest'
import { adaptiveRanking, familyMembers, scoreMethod, v07Ranking } from '../src/modules/identification/v07'

const unit = (score: number) => Float32Array.from([score, Math.sqrt(1 - score ** 2), ...Array(766).fill(0)])
const probes = [.1, -.5, .7, .6].map((score, i) => ({
  id: String(i), name: String(i), prompt: String(i), tokens: 3,
  family: ['A','B','A','C'][i], vector: unit(score),
}))

test('maximum over every genus preserves the winning prompt, negative scores and independent ranks', () => {
  const { families, genera } = v07Ranking(unit(1), probes, true)
  expect(genera.map(r => r.name)).toEqual(['2','3','0','1'])
  expect(families.map(r => r.family)).toEqual(['A','C','B'])
  expect(families[0].prompt).toBe('2')
  expect(families[2]).toMatchObject({ rank: 3, score: -.5 })
  expect(genera[3].rank).toBe(4)
  expect(v07Ranking(unit(1), probes.slice(0,2), false).genera).toEqual([])
})

test('G08 pairs independent scores by genus before the family maximum', () => {
  const second = probes.map((p,i) => ({ ...p, vector: unit([.9, -.7, -.5, .2][i]), prompt: 'second ' + i })).reverse()
  const result = scoreMethod(unit(1), { G02: probes, G06: second }, 'G08')
  expect(result.families[0]).toMatchObject({ name: '0', prompt: '0', prompt06: 'second 0' })
  expect(result.families[0].score).toBeCloseTo(.5)
  expect(result.families.at(-1)?.score).toBeCloseTo(-.6)
  expect(() => scoreMethod(unit(1), { G02: probes, G06: second.slice(1) }, 'G08')).toThrow()
})

test('adaptive resolves genus before family and otherwise preserves G04', () => {
  const pack = {
    G04: probes, G06: probes.map(p => ({ ...p, prompt: 'override', vector: unit(.9) })),
    F01: probes.filter(p => p.id !== '2').map(p => ({ ...p, id: p.family })),
  }
  const config = { version: 'test', familyOverrides: [{ familyId: 'A', representation: 'G06' as const }],
    genusOverrides: [{ familyId: 'A', genusId: '2', genus: '2', representation: 'G04' as const }] }
  const { families, genera } = adaptiveRanking(unit(1), pack, config)
  expect(families[0]).toMatchObject({ id: '0', profile: 'G06', prompt: 'override' })
  expect(genera.slice(1).map(g => g.profile)).toEqual(['G04','G04','G04'])
  expect(genera[1]).toMatchObject({ id: '2', prompt: '2' })
  const direct = adaptiveRanking(unit(1), pack, { ...config, familyOverrides: [{ familyId: 'B', representation: 'F01' }] })
  expect(direct.genera.some(g => g.family === 'B')).toBe(false)
  expect(direct.families.find(f => f.family === 'B')?.profile).toBe('F01')
  expect(() => adaptiveRanking(unit(1), pack, { ...config, genusOverrides: [
    { ...config.genusOverrides[0], familyId: 'B' },
  ] })).toThrow()
})

test('family membership does not depend on score availability or shortlist', () => {
  const birds = new Map(probes.map(p => [p.id, { family: p.family, englishName: p.name, scientificName: p.name }]))
  const rows = familyMembers('A', birds, new Set(['0','1','2']), [{ id: '2', score: -.3 }],
    [{ id: '0', characteristic: 0 }])
  expect(rows.map(r => [r.id, r.C, r.B])).toEqual([['0',0,null],['2',null,-.3]])
  expect(familyMembers('A', birds, new Set(['1']), [], [])).toEqual([])
})
