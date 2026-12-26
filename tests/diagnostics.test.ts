import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { diagnosticData, filename, validateProfiles } from '../scripts/data/p9'
import { promptsFor } from '../src/modules/identification/finalSelection'
import { shortlistFeatures } from '../src/infrastructure/p9'
import type { NativeData } from '../src/modules/identification/nativePrompt'
import registry from '../src/app/p9.json'

const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'))
const native='tools/ai/outputs/r16.4/native.json'
const available=existsSync(filename) && existsSync(native)
const targets=['Blue-eared Barbet','Indochinese Barbet','Asian Brown Flycatcher',
  'Brown-breasted Flycatcher','Brown-streaked Flycatcher','Dark-sided Flycatcher']

test.skipIf(!available)('R17.3 binds all profiles by UUID and preserves all frozen positions',async()=>{
  const {profiles}=await diagnosticData()
  const data:NativeData=read(native)
  const input=read(filename) as {
    species:{speciesId:string,existingP1ToP9:{prompts:Record<string,{text:string}>}}[]
  }
  const saved=new Map(input.species.map(r=>[r.speciesId,r]))
  expect(profiles).toHaveLength(711)
  expect(profiles.filter(p=>p.review==='draft_pending_biological_review')).toHaveLength(695)
  const names=new Set<string>()
  for(const p of profiles){
    const row=data.rows[p.id]
    const texts=promptsFor(row.prompt,p)
    expect(texts).toHaveLength(9)
    expect(texts.every(t=>t && t.length<=2048)).toBe(true)
    for(const text of texts.slice(3)) expect(text).toContain(p.characteristics.join(' and '))
    if(registry.profiles.some(f=>f.id===p.id)){
      texts.forEach((t,i)=>expect(t).toBe(saved.get(p.id)!.existingP1ToP9.prompts['P'+(i+1)].text))
    }
    if(targets.includes(row.name)) names.add(row.name)
  }
  expect(names).toEqual(new Set(targets))
})

test.skipIf(!available)('invalid diagnostic profiles, identity collisions or changed approvals are explicit',()=>{
  const data:Parameters<typeof validateProfiles>[0]=read(filename)
  const birds=read('data/master/birds.json').species
  const check=()=>validateProfiles(data,birds)
  const row=data.species.pop()!
  expect(check).toThrow(/Missing diagnostic/)
  data.species.push(row,row)
  expect(check).toThrow(/duplicate/)
  data.species.pop()
  const approved=data.species.find(r=>r.speciesId===registry.profiles[0].id)!
  const p=approved.diagnosticProfile
  p.characteristics=['']
  expect(check).toThrow(/invalid diagnostic/)
  p.characteristics=['synthetic']
  expect(check).toThrow(/frozen wording/)
})

test('a different checkpoint cannot reuse a session cache',async()=>{
  await expect(shortlistFeatures({revision:'other',native:{},features:new Map(),profiles:new Map(),
    encoded:new Map(),version:'test'},['x'])).rejects.toThrow(/revision/)
})

const python=existsSync('tools/ai/.venv/Scripts/python.exe')?'tools/ai/.venv/Scripts/python.exe':'tools/ai/.venv/bin/python'
test.skipIf(!available || !existsSync(python))('all prompt positions fit the local tokenizer',async()=>{
  const {profiles}=await diagnosticData()
  const data:NativeData=read(native)
  const texts=profiles.flatMap(p=>promptsFor(data.rows[p.id].prompt,p))
  const counts:number[]=JSON.parse(execFileSync(python,['-B','-X','utf8','-c',`
import sys,json
sys.path.insert(0,'tools/ai')
import identify
tokenizer=identify.open_clip.get_tokenizer(f"local-dir:{identify.MODEL_DIR}")
print(json.dumps([len(tokenizer.encode(t))+2 for t in json.load(sys.stdin)]))
`],{input:JSON.stringify(texts),encoding:'utf8'}))
  expect(counts).toHaveLength(6399)
  expect(Math.max(...counts)).toBeLessThanOrEqual(77)
  console.log('Token range',Math.min(...counts),Math.max(...counts))
},120000)
