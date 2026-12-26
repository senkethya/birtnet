import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { expect, test } from 'vitest'
import { calibration, reliability } from '../src/modules/identification/reliability'
import { revision } from '../src/infrastructure/release'

function estimate(...scores: (number | undefined)[]) {
  return reliability(scores, true, revision)
}

test('use unrounded half-open intervals, including adjacent IEEE 754 values', () => {
  for (const [gap, below, at] of [[0.010,43.5,66.7],[0.015,66.7,81],[0.020,81,95.5]]) {
    const floats = Float64Array.of(gap)
    const bits = new BigUint64Array(floats.buffer)
    bits[0]--
    expect(estimate(floats[0],0).estimatedConfidence).toBe(below)
    expect(estimate(gap,0).estimatedConfidence).toBe(at)
    bits[0]+=2n
    expect(estimate(floats[0],0).estimatedConfidence).toBe(at)
  }
  expect(estimate(.6,.6).estimatedConfidence).toBe(43.5)
  expect(estimate(1,-1).estimatedConfidence).toBe(95.5)
})

test('invalid top pair stays unavailable even with a valid third candidate', () => {
  for (const scores of [[], [.6], [.6,undefined,.4], [NaN,.4], [Infinity,.4], [.5,-Infinity], [.6,.7], [1.1,.4], [0,-1.1]]) {
    expect(estimate(...scores)).toMatchObject({ winningGap:null, estimatedConfidence:null, classification:null, calibrationSampleCount:null })
  }
})

test('configuration and lower ranks affect applicability and diagnostics only', () => {
  const scores = [.5,.48,.45,.44,.43,.42,.41,.4,.39,.38,...Array(615).fill(0)]
  const r = estimate(...scores)
  expect(r).toMatchObject({ estimatorVersion:'R17.7', sourceEvaluation:'R17.5', calibrationApplicable:true,
    gapToThird:.5-.45, gapToFifth:.5-.43, gapToTenth:.5-.38 })
  expect(reliability(scores,false,revision)).toEqual({...r,calibrationApplicable:false})
  expect(reliability(scores,true,'other')).toEqual({...r,calibrationApplicable:false})
  expect(estimate(.5,.48)).toMatchObject({calibrationApplicable:false,estimatedConfidence:r.estimatedConfidence,gapToThird:null})
})

const path = 'tools/ai/outputs/r17.5/cases.csv'
test.skipIf(!existsSync(path))('R17.5 frozen labelled photographs reproduce empirical counts', () => {
  const rows: [string,number,number,boolean,boolean][] = JSON.parse(execFileSync('tools/ai/.venv/Scripts/python.exe',['-c',`
import csv,json
rows=csv.DictReader(open('${path}',encoding='utf-8-sig'))
print(json.dumps([[r['uuid'],float(r['cosine1']),float(r['cosine2']),r['BioCLIP']==r['expected'],r['expected']=='Collared Owlet']
 for r in rows if r['population']=='current' and r['uuid']]))
`],{encoding:'utf8'}))
  expect(rows.length).toBe(388)
  expect(new Set(rows.map(row=>row[0])).size).toBe(76)
  const counts = calibration.bands.map(b => {
    const group = rows.filter(([,a,c])=>estimate(a,c).classification===b.classification)
    const correct = group.filter(row=>row[3]).length
    expect([correct, group.length-correct]).toEqual([b.correct,b.incorrect])
    if (b.classification==='High') expect(group.some(row=>row[4]&&!row[3])).toBe(true)
    return [group.length,correct]
  })
  expect(counts).toEqual([[69,30],[30,20],[21,17],[268,256]])
})
