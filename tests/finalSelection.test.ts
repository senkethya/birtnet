import { p9Csv } from '../src/infrastructure/p9Export'
import { compareP9 } from '../src/modules/identification/p9'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { archivedPrompts } from '../scripts/data/p9'
import library from '../src/app/p9.json'
import { decide, positions, promptsFor, scoreTexts } from '../src/modules/identification/finalSelection'
import { vector } from '../src/infrastructure/research'
import type { NativeData } from '../src/modules/identification/nativePrompt'

function synthetic(...scores:(number|null)[][]) {
  return decide(scores.map((values,i)=>({
    id:String(i),prompts:positions.map((text,j)=>({text,tokens:12,cosine:values[j%values.length]})),
  })))
}

test('maximum, mean and prompt votes only, stable remaining order',()=>{
  const r=synthetic([0],[0.9,0,0],[0.6],[0.1],[0.2])
  expect(r.maximum).toBe('1')
  expect(r.majority).toBe('2')
  expect(r.unanimous).toBeNull()
  expect(r.final).toEqual(['2','1','0','3','4'])
  expect(r.candidates.map(c=>c.methodVotes)).toEqual([0,1,2,0,0])
  expect(r.candidates[2].votes).toBe(6)
  expect(r.candidates[2].totalRank).toBe(1)
  expect(synthetic([0],[0.5],[0.2],[0.1],[0]).unanimous).toBe('1')
})

test('three different winners, exact tie, and incomplete evidence retain original order',()=>{
  const split=synthetic([0],[1,0,0],[0.5],[0,0.6,0.6],[0.1])
  expect([split.maximum,split.average,split.voting]).toEqual(['1','2','3'])
  expect(split.final).toEqual(split.original)
  expect(split.fallback).toBe(true)
  const tied=synthetic([0],[0.6],[0.6],[0.2],[0.3])
  expect(tied.positionsWon.every(x=>x===null)).toBe(true)
  expect(tied.voting).toBeNull()
  expect(tied.final).toEqual(tied.original)
  const missing=synthetic([0],[1],[0.5],[0.6],[0.2,0.1,null])
  expect(missing.complete).toBe(false)
  expect(missing.final).toEqual(missing.original)
  expect(missing.positionsWon.slice(0,3)).toEqual(['1','1',null])
  expect(missing.candidates[4].total).toBeNull()
  expect(missing.candidates[1].methodVotes).toBeNull()
  expect(missing.p9).toBeNull()
})

const root='tools/ai/outputs/'
function read(file:string) {return readFileSync(root+file,'utf8')}
const python=existsSync('tools/ai/.venv/Scripts/python.exe')?'tools/ai/.venv/Scripts/python.exe':'tools/ai/.venv/bin/python'
test.skipIf(!existsSync(python) || !existsSync(root+'r16.6/images.npz') || !existsSync(root+'r14/private/images.json') || !existsSync(root+'r16.7F-3/text.npy'))(
  'exact archived prompts, scores and R16.7 decisions on frozen triples',async()=>{
    const native:NativeData=JSON.parse(read('r16.4/native.json'))
    const archive=await archivedPrompts()
    const cache=new Map<string,{vector:Float32Array,tokens:number}>()
    for(const [i,p] of library.profiles.entries()){
      const texts=promptsFor(native.rows[p.id].prompt,p)
      expect(texts).toEqual(archive[i].map(x=>x.text))
      expect(promptsFor(native.rows[p.id].prompt)).toEqual([...texts.slice(0,3),null,null,null,null,null,null])
      for(const row of archive[i]) cache.set(row.text,{tokens:row.tokens,vector:vector(row.vector)})
    }
    const images=JSON.parse(read('r14/private/images.json')) as {sha256:string,O:string}[]
    let cases=0
    for(const version of ['A','B','C-2','D','E','F-3']){
      const [header,...lines]=read('r16.7'+version+'/cases.csv').trim().split(/\r?\n/)
      for(const line of lines){
        const cells=Array.from(line.matchAll(/(?:^|,)("(?:[^"]|"")*"|[^,]*)/g),m=>m[1])
        const r=Object.fromEntries(header.split(',').map((h,i)=>[h,cells[i]]))
        // S02 and S07 entered the investigation after the R14 cache was frozen.
        const cached=images.find(x=>x.sha256===r.sha256)?.O ?? execFileSync(python,['-B','-c',
          'import base64,numpy,sys; print(base64.b64encode(numpy.load(sys.argv[1])[sys.argv[2]].tobytes()).decode())',
          root+'r16.6/images.npz',r.sha256],{encoding:'utf8'}).trim()
        const query=vector(cached)
        const keys=Object.keys(r).filter(k=>k.endsWith('_species')).map(k=>k[0])
        expect(keys.length).toBe(3)
        const result=decide(keys.map(k=>{
          const id=r[k+'_species']
          const profile=library.profiles.find(p=>native.rows[p.id].name===id)!
          const prompts=scoreTexts(query,promptsFor(native.rows[profile.id].prompt,profile),cache)
          prompts.forEach((v,i)=>expect(v.cosine).toBeCloseTo(Number(r[k+'_'+positions[i]]),12))
          return {id,prompts}
        }))
        expect(result.positionsWon).toEqual(positions.map(p=>r[p+'_vote']))
        expect([result.maximum,result.average,result.voting,result.majority,result.unanimous])
          .toEqual(['M1','M2','M3','D2','D3'].map(k=>r[k]==='No consensus'?null:r[k]))
        result.candidates.forEach((c,i)=>{
          expect(c.votes).toBe(Number(r[keys[i]+'_promptVotes']))
          expect(c.methodVotes).toBe(Number(r[keys[i]+'_methodVotes']))
          expect(c.total).toBeCloseTo(Number(r[keys[i]+'_total']),12)
        })
        cases++
      }
    }
    expect(cases).toBe(19)
  })

test('R17.0 snapshots and applied R17.1 columns export together',()=>{
  const hits=Array.from({length:5},(_,i)=>({id:String(i),rank:i+1,name:String(i),cosine:1-i/10,probability:0,path:''}))
  const baseline=compareP9(hits,Float32Array.of(1),new Map())
  const legacy={time:'t',helper:'R17.0',notes:'old',photo:{name:'fixture'},sourceId:'source',outcome:'Incomplete characteristic coverage',
    baseline,current:baseline,official:{scope:'recorded',version:'R15.5',candidates:5,population:hits.map(r=>r.id),
      cosines:hits.map(r=>r.cosine),probabilities:hits.map(r=>r.probability)}}
  const csv=p9Csv([legacy,{...legacy,helper:'R17.1',decision:synthetic([0],[1],[0.5],[0.6],[0.2,0.1,null])}])
  expect(csv.split('\r\n')).toHaveLength(21)
  expect(csv).toContain('R17.0')
  expect(csv).toContain('P9_tokens')
  expect(csv).toContain('Incomplete coverage')
})
