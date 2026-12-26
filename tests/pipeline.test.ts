import { expect, test } from 'vitest'
import { retrieve, summarize, type Selection } from '../src/modules/identification/pipeline'
import { orderRows, type Row } from '../src/modules/identification/recognition'
import type { Bird } from '../src/modules/bird/catalogue'

function row(id: string, family: string, name: string, scores: Record<string, number>): Row {
  return { id, family, name, values: Object.fromEntries(Object.entries(scores).map(([k, score]) => [k, { score }])) }
}
const tax = {
  families: [row('A','A','A',{ F01:.9, G04:.2 }),row('B','B','B',{ F01:.2, G04:.8 })],
  genera: [row('g1','A','One',{ G04:.1, G06:.8 }),row('g2','B','Two',{ G04:.7, G06:.2 })],
}
const rows: Row[] = [
  row('1','A','First',{ C:0, B:.8 }),row('2','A','Second',{ B:.9 }),row('3','B','Third',{ C:.3, B:.7 }),
].map(r=>({ ...r, bird: { scientificName: (r.family === 'A' ? 'One ' : 'Two ') + r.name } as Bird }))
const selection: Selection = { scope:'union', familyMethod:'F01', genusMethod:'G04', speciesMethod:'C',
  manualFamily:'', manualGenus:'', limit:1 }
const methods = { family:['F01','G04'], genus:['G04','G06'], species:['C','B'] }
const expected = { id:'1', englishName:'First', family:'A', genus:'One' }
const get = (change: Partial<Selection> = {}) => retrieve(tax,rows,{ ...selection, ...change },['C'])

test('F and G pick independent winners and overlapping UUIDs appear once', () => {
  expect(get().selection).toMatchObject({ family:'A', genus:'Two', retained:3, coverage:{C:2} })
  expect(get({ scope:'family' }).visible.map(r=>r.id)).toEqual(['1','2'])
  expect(get({ scope:'genus' }).visible.map(r=>r.id)).toEqual(['3'])
  expect(get({ genusMethod:'G06' }).visible.map(r=>r.id)).toEqual(['1','2'])
  expect(get({ manualFamily:'B', manualGenus:'Two' }).visible.map(r=>r.id)).toEqual(['3'])
  expect(get({ familyMethod:'G04' }).selection.genus).toBe('Two')
})

test('global K uses active evidence only and ignores taxonomy, sort and missing values', () => {
  const result = get({scope:'global', manualFamily:'A', manualGenus:'One', limit:3})
  expect(result.visible.map(r=>r.id)).toEqual(['3','1'])
  expect(orderRows(result.visible,'B').map(r=>r.id)).toEqual(['1','3'])
  expect(result.visible.map(r=>r.id)).toEqual(['3','1'])
  expect(get({scope:'global', speciesMethod:'B'}).visible[0].id).toBe('2')
})

test('summaries separate missing evidence, zero, excluded targets and unlabelled images', () => {
  const result = get()
  const plain = summarize(tax,rows,result,methods)
  const labelled = summarize(tax,rows,result,methods,expected)
  expect(plain.every(s=>!s.status && !s.correct)).toBe(true)
  expect(plain.map(s=>s.top)).toEqual(labelled.map(s=>s.top))
  expect(labelled.map(s=>s.status)).toEqual(['correct','incorrect','incorrect','correct','incorrect','incorrect'])
  expect(labelled[4].correct).toMatchObject({rank:2,score:0})
  const missing = { ...expected, id:'2', englishName:'Second' }
  expect(summarize(tax,rows,result,methods,missing)[4]).toMatchObject({ status:'unavailable', correct:{rank:null,score:null} })
  expect(summarize(tax,rows,get({scope:'global'}),methods,missing)[4].status).toBe('unavailable')
  for (const scope of ['genus','global'] as const) {
    expect(summarize(tax,rows,get({scope}),methods,expected)[4]).toMatchObject({status:'excluded', correct:{rank:null,score:0}})
  }
  expect(summarize(tax,rows,get({scope:'family'}),methods,expected)[4].status).toBe('correct')
})
