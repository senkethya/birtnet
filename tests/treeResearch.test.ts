import { expect, test } from 'vitest'
import { evaluateTree, matchedRows, treeRanking, type Label } from '../src/modules/identification/treeResearch'
import type { Bird } from '../src/modules/bird/catalogue'
import { classify, type OfficialData } from '../src/modules/identification/official'
import region from '../data/occurrence/cambodia.json'

const ids = region.verifiedRecorded.slice(0,3)
const mapping = ids.map((id,index) => ({ id,index,scientificName:'G '+index,
  lineage:['Animalia','Chordata','Aves','Order',index === 2 ? 'Other' : 'Family','G',String(index)] }))
const labels: Label[] = mapping.map(r => [r.lineage,'common'])
const scores = new Float64Array([0.4,0.4,0.5])

test('official softmax and full-path grouping match the R12 production classifier', () => {
  const vectors = new Float32Array(3*768)
  ids.forEach((_,i) => { vectors[i*768+i] = 1 })
  const image = new Float32Array(768)
  image.set([...scores,Math.sqrt(0.43)])
  const data: OfficialData = {
    scale:2,vectors,taxonomy:new Map(mapping.map(r => [r.id,r.lineage])),
    species:mapping.map(r => ({ ...r,englishName:'common',occurrenceStatus:'RECORDED',taxonomyStatus:'MATCHED' })),
  }
  const ref = classify(image,data)
  const ranking = treeRanking(scores,labels,mapping,2)
  expect(ranking.species.rows.map(r => r.id)).toEqual(ref.species.map(r => r.id))
  for (const level of ['family','genus','order'] as const) {
    expect(ranking[level].rows.map(r => r.path)).toEqual(ref[level].map(r => r.name))
    ranking[level].rows.forEach((r,i) => expect(r.probability).toBeCloseTo(ref[level][i].score,6))
  }
  expect(ranking.family.rows[0].contributors).toHaveLength(2)
})

test('changing labels annotates each level independently and leaves rankings untouched', () => {
  const ranking = treeRanking(scores,labels,mapping,2)
  const before = structuredClone(ranking)
  expect(evaluateTree(ranking,mapping,{id:ids[2]} as Bird).map(s => s.status))
    .toEqual(['correct','incorrect','incorrect','correct'])
  expect(evaluateTree(ranking,mapping,{id:ids[0]} as Bird)[3].rank).toBe(2)
  expect(evaluateTree(ranking,mapping)[3].status).toBeUndefined()
  expect(ranking).toEqual(before)
})

test('matched candidates require mapping and evidence, including zero', () => {
  const rows = [...ids,'unmapped'].map((id,i) => ({id,name:id,family:'F',values:Object.fromEntries(i===1 ? [] : [['B',{score:0}]])}))
  expect(matchedRows(rows,'B',mapping).map(r => r.id)).toEqual([ids[0],ids[2]])
  const ranking = treeRanking(new Float64Array(),[],[],2)
  expect(evaluateTree(ranking,mapping,{id:ids[0]} as Bird)[3].status).toBe('excluded')
  expect(evaluateTree(ranking,mapping,{id:'x',scientificName:'X y'} as Bird)[3].status).toBe('unavailable')
})

test('global inspection retains mapped targets outside top 100 and ignores tiny group contributions', () => {
  const names: Label[] = Array.from({length:150},(_,i) => [[...mapping[0].lineage.slice(0,6),String(i)],''])
  const rows = treeRanking(Float64Array.from(names,(_,i) => i/150),names,mapping,100,true)
  expect(rows.species.count).toBe(150)
  expect(rows.species.rows.find(r => r.id===ids[0])?.rank).toBe(150)
  expect(rows.order.rows[0].count).toBeLessThan(150)
})
