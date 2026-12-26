import { expect, test } from 'vitest'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { candidates, inspectNative, nativeCosine, type NativeData } from '../src/modules/identification/nativePrompt'
import type { Mapping } from '../src/modules/identification/treeResearch'
import { vector } from '../src/infrastructure/research'
import { frozenPins } from '../src/infrastructure/useTree'

test('target-only substitution keeps frozen shortlist membership, stable ties and competitor scores', () => {
  const mapping = Array.from({length:13}, (_,i) => ({
    id:String(i), lineage:[], scientificName:'', index:i, policy:i === 12 ? 'potentialOnly' : 'verifiedRecorded',
  }))
  const scores = new Map(mapping.map(({id},i) => [id, 1-i/20]))
  const data = {rows:Object.fromEntries(mapping.map(({id},i) =>
    [id, {family:i<5?'A':'B',genus:i<2?'X':'Y'}]))} as NativeData
  const select = (scope: Parameters<typeof candidates>[4]) => candidates(mapping,scores,data,'0',scope,['1','4','12'])
  expect(select('Same family')).toHaveLength(5)
  expect(select('Same genus')).toHaveLength(2)
  expect(select('Recorded Cambodia')).toHaveLength(12)
  expect(select('Manual').map(r => r.id)).toEqual(['1','4'])
  const pool = select('Official Top-10')
  const snapshot = structuredClone(pool)
  expect(inspectNative(pool,'10',1).rank).toBeNull()
  expect(inspectNative(pool,'0',0.95).rank).toBe(1)
  expect(inspectNative(pool,'0',-0.1)).toMatchObject({rank:10,rival:{id:'1',cosine:0.95}})
  expect(pool).toEqual(snapshot)
  expect(inspectNative(pool.slice(0,1),'0',0).margin).toBeNull()
})

const root = 'tools/ai/outputs/'
test.skipIf(!existsSync(root+'r16.4/checks.json'))('six local R16.3 cases reproduce all 18 frozen or edited scores and ranks', () => {
  const bytes = readFileSync(root+'r15.5/baseline.f32')
  const metadata = readFileSync(root+'r15.5/baseline.json')
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(frozenPins.embeddings)
  expect(createHash('sha256').update(metadata).digest('hex')).toBe(frozenPins.mapping)
  const rows: Mapping[] = JSON.parse(metadata.toString()).rows
  const data: NativeData = JSON.parse(readFileSync(root+'r16.4/native.json','utf8'))
  const samples = JSON.parse(readFileSync(root+'r16.4/checks.json','utf8'))
  const matrix = new Float32Array(Uint8Array.from(bytes).buffer)
  expect(data.presets).toHaveLength(6)
  data.presets.forEach(({id,prompts},i) => {
    const sample = samples[i]
    expect(prompts).toEqual(sample.prompts)
    const image = vector(sample.image)
    const scores = new Map(rows.map((r,j) => [r.id,nativeCosine(image,matrix.subarray(j*768,(j+1)*768))]))
    const pool = candidates(rows,scores,data,id,'Same family',[])
    const values = [scores.get(id)!, ...prompts.map(text => nativeCosine(image,vector(data.encoded[text].vector)))]
    const results = values.map(v => inspectNative(pool,id,v))
    expect(values).toEqual(sample.scores)
    expect(results.map(r => r.rank)).toEqual(sample.ranks)
    expect(results.every(r => r.rival?.cosine === results[0].rival?.cosine)).toBe(true)
  })
})
