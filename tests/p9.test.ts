import { existsSync, readFileSync } from 'node:fs'
import { test, expect } from 'vitest'
import { p9Vectors } from '../scripts/data/p9'
import library from '../src/app/p9.json'
import { compareP9, p9Prompt, outcome, type Feature } from '../src/modules/identification/p9'
import { similarity } from '../src/modules/identification/attributes'
import { vector } from '../src/infrastructure/research'
import { trial } from '../src/infrastructure/p9'

const hits = Array.from({length:6},(_,i)=>({
  name:String(i), id:String(i), rank:i+1, probability:0, cosine:0.9-i/10,path:''
}))
const feature = (n:number):Feature=>({...library.profiles[0], vector:Float32Array.of(n)})
const image=Float32Array.of(1)

test('P9 takes only official first five and distinguishes missing from zero',()=>{
  const features=new Map(hits.map((h,i)=>[h.id,feature(i)]))
  const before=structuredClone(hits)
  features.delete('1')
  const partial=compareP9(hits,image,features)
  expect(partial.rows.map(r=>r.p9)).toEqual([0,null,2,3,4])
  expect(partial.winner).toBeNull()
  expect(partial.margin).toBeNull()
  expect(outcome(partial,'4')).toContain('Incomplete')
  features.set('1',feature(1))
  const full=compareP9(hits,image,features)
  expect(full.winner).toBe('4')
  expect(full.margin).toBe(1)
  expect(outcome(full,'0')).toBe('Only BioCLIP correct')
  expect(outcome(full,'4')).toBe('Only P9 correct')
  expect(outcome(full,'2')).toBe('Both incorrect')
  expect(outcome(full)).toBe('Identification uncertain')
  features.set('0',feature(4))
  expect(compareP9(hits,image,features).winner).toBeNull()
  features.set('0',feature(6))
  expect(outcome(compareP9(hits,image,features),'0')).toBe('Both methods correct')
  expect(hits).toEqual(before)
})

test('all pinned prompts round trip and session cache does not edit approvals',async()=>{
  expect(new Set(library.profiles.map(p=>p.id)).size).toBe(16)
  for(const p of library.profiles) {
    expect(p9Prompt(p)).toBe(p.text)
    expect(p.tokens).toBeLessThanOrEqual(77)
  }
  expect(p9Prompt({birdType:'owl',characteristics:[]})).toBe('')
  const f=feature(0)
  const edit=await trial(f,new Map([[f.text,f]]))
  expect(edit.vector).toBe(f.vector)
  expect(edit.review).toBe('unreviewed')
  expect(f.review).toBe('approved for research')
})

const root='tools/ai/outputs/'
test.skipIf(!existsSync(root+'r14/private/images.json') || !existsSync(root+'r16.7F-3/text.npy'))(
  'replays historical D01, E01 and F01 with the actual research cache',async()=>{
    const data=JSON.parse(readFileSync(root+'r14/private/images.json','utf8')) as {sha256:string,O:string}[]
    const vectors=(await p9Vectors()).map(vector)
    const catalogue=JSON.parse(readFileSync('public/local-ai/birds.json','utf8')).species as {id:string,englishName:string}[]
    for(const profile of library.profiles) expect(catalogue.some(b=>b.id===profile.id)).toBe(true)
    for(const version of ['D','E','F-3']){
      const [header,line]=readFileSync(root+'r16.7'+version+'/cases.csv','utf8').split(/\r?\n/)
      const cells=line.match(/("(?:[^"]|"")*"|[^,]+)(?=,|$)/g)!
      const record=Object.fromEntries(header.split(',').map((h,i)=>[h,cells[i]]))
      const query=vector(data.find(r=>r.sha256===record.sha256)!.O)
      const keys=Object.keys(record).filter(k=>k.endsWith('_P9'))
      expect(keys).toHaveLength(3)
      for(const key of keys){
        const id=catalogue.find(b=>b.englishName===record[key[0]+'_species'])!.id
        const index=library.profiles.findIndex(p=>p.id===id)
        expect(similarity(query,vectors[index])).toBeCloseTo(Number(record[key]),12)
      }
    }
  })
