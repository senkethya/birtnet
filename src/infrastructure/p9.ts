import { promptsFor } from '../modules/identification/finalSelection'
import type { NativeData } from '../modules/identification/nativePrompt'
import type { Encoded } from './prompts'
import { revision } from './release'
import { encodePrompts } from './prompts'
import { vector } from './research'
import { sha256 } from './release'
import library from '../app/p9.json'
import { p9Prompt, type Diagnostic, type Feature } from '../modules/identification/p9'

type Profile = Omit<Feature,'text'|'tokens'|'vector'> & {id:string}
export const p9Version = library.version
export type Library = {
  profiles:Map<string,Profile>, version:string, revision:string, features:Map<string,Feature>, native:NativeData['rows'], encoded:Map<string,Encoded>
}

export async function loadP9(): Promise<Library> {
  const [response,identity] = await Promise.all(['/_research/p9','/_research/tree/native.json'].map(path=>fetch(path,{cache:'no-store'})))
  if (!response.ok) throw Error(await response.text() || 'Missing diagnostic data')
  if (!identity.ok) throw Error('Missing native taxonomy cache')
  const {rows:data,diagnostics}: {
    rows:{text:string,tokens:number,vector:string}[][],diagnostics:{profiles:Profile[],version:string}
  } = await response.json()
  const native:NativeData=await identity.json()
  if (native.model!==revision) throw Error('Incompatible identity cache')
  const features = new Map<string,Feature>()
  const encoded = new Map<string,Encoded>()
  for(const [text,row] of Object.entries(native.encoded)) encoded.set(text,{tokens:row.tokens,vector:vector(row.vector)})
  for (const [i,p] of library.profiles.entries()) {
    const exact=promptsFor(native.rows[p.id].prompt,p)
    for(const [j,text] of exact.entries()){
      const row=data[i][j]
      if (!text || row.text!==text) throw Error('Incompatible prompt')
      encoded.set(text,{tokens:row.tokens,vector:vector(row.vector)})
    }
    const embedding = encoded.get(p.text)?.vector
    if (p.review !== 'approved for research' || features.has(p.id) || !embedding ||
        p.tokens!==data[i][8].tokens || await sha256(embedding.slice().buffer)!==p.sha256) throw Error('Invalid P9 profile')
    features.set(p.id,{...p,vector:embedding})
  }
  const profiles=new Map(diagnostics.profiles.map(p=>[p.id,p]))
  if(profiles.size!==711 || Object.keys(native.rows).some(id=>!profiles.has(id)))
    throw Error('Diagnostic UUID coverage mismatch')
  return {features,encoded,native:native.rows,profiles,version:diagnostics.version,revision}
}

// Resolve only the official shortlist. The temporary strings are never a second registry.
export async function shortlistFeatures(library:Library, ids:string[]) {
  if (library.revision!==revision) throw Error('Model revision changed. Reload the helper.')
  const plans=ids.map(id=>{
    const profile=library.profiles.get(id)
    if (!profile) throw Error('Missing diagnostic profile · '+id)
    return {id,profile,texts:promptsFor(library.native[id].prompt,profile)}
  })
  await prepareTexts(library,plans.flatMap(p=>p.texts))
  const features=new Map<string,Feature>()
  for(const {id,profile,texts} of plans){
    for (const [i,text] of texts.entries()) {
      if (!text || !library.encoded.get(text)?.vector)
        throw Error('Missing or over-length P'+(i+1)+' · '+library.native[id].name)
    }
    const text=texts[8]!
    const row=library.encoded.get(text)!
    features.set(id,library.features.get(id) ?? {...profile,text,vector:row.vector!,tokens:row.tokens})
  }
  return features
}

// Serialize requests to the single local Prompt Laboratory encoder, including across rapid scope changes.
let pending=Promise.resolve()
export function prepareTexts(library:Library, prompts:(string|null)[]) {
  const run=pending.then(async()=>{
    const missing=[...new Set(prompts.filter((s):s is string=>!!s && !library.encoded.has(s)))]
    if (!missing.length) return
    const values=await encodePrompts(missing)
    missing.forEach((text,i)=>library.encoded.set(text,values[i]))
  })
  pending=run.catch(()=>{})
  return run
}

// Session-only, exact-text cache. The Prompt Laboratory server validates the checkpoint.
export async function trial(input: Diagnostic, cache: Map<string,Feature>) {
  const text = p9Prompt(input)
  if (!text || text.length > 2048) throw Error('Enter a bird type and one or two characteristics.')
  let encoded = cache.get(text)
  if (!encoded) {
    const [value] = await encodePrompts([text])
    if (!value.vector) throw Error(value.tokens + ' tokens exceeds the 77-token limit.')
    encoded = {...input,text,vector:value.vector,tokens:value.tokens,version:p9Version+' session',review:'unreviewed',source:['Session edit']}
    cache.set(text,encoded)
  }
  return {...encoded,...input,version:p9Version+' session',review:'unreviewed',source:['Session edit']}
}
