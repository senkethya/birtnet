import { p9Prompt, type Diagnostic } from './p9'
import { similarity } from './attributes'
type Encoded = { tokens:number, vector:Float32Array|null }

export const positions = ['P1','P2','P3','P4','P5','P6','P7','P8','P9']

// P1 comes from the pinned native reconstruction, including its original common name.
export function promptsFor(native:string, diagnostic?:Diagnostic): (string|null)[] {
  const match = /^an image of Animalia Chordata Aves (\S+ \S+ (\S+ \S+)) (with common name .+\.)$/.exec(native)
  if (!match) throw Error('Invalid native identity')
  const [,taxonomy,scientific,common] = match
  const base = 'an image of '+taxonomy
  const identity = [native,base+' '+common,base+'.']
  const p9 = diagnostic && p9Prompt(diagnostic)
  if (!p9) return [...identity,null,null,null,null,null,null]
  const trait = diagnostic.characteristics.map(s=>s.trim()).filter(Boolean).join(' and ')
  return [...identity, base+', with '+trait+'.', base+' showing '+trait+'.',
    base+'. The bird has '+trait+'.', p9.slice(0,-1)+', '+taxonomy+'.',
    'an image of '+scientific+' with '+trait+'.',p9]
}

type Score = { text:string|null, tokens:number|null, cosine:number|null }
type Candidate = { id:string, prompts:Score[] }
export function scoreTexts(image:Float32Array, texts:(string|null)[], cache:ReadonlyMap<string,Encoded>) {
  return texts.map(text=>{
    const row = text ? cache.get(text) : undefined
    return {text,tokens:row?.tokens ?? null,cosine:row?.vector ? similarity(image,row.vector) : null}
  })
}

// R16.7 requires a strict maximum across the whole field. Equal maxima abstain.
export function decide(rows:Candidate[]) {
  if (!rows.length || rows.some(r=>r.prompts.length!==9) || new Set(rows.map(r=>r.id)).size!==rows.length)
    throw Error('Invalid candidate matrix')
  function winner(values:(number|null)[]) {
    if (!values.every(v=>v!==null && Number.isFinite(v))) return null
    const best=Math.max(...values as number[])
    return values.indexOf(best)===values.lastIndexOf(best) ? rows[values.indexOf(best)].id : null
  }
  const positionsWon=positions.map((_,i)=>winner(rows.map(r=>r.prompts[i].cosine)))
  const complete=rows.every(r=>r.prompts.every(p=>p.cosine!==null))
  const stats=rows.map(({id,prompts},index)=>{
    const scores=prompts.map(p=>p.cosine).filter((v):v is number=>v!==null)
    const total=scores.length===9 ? scores.reduce((s,x)=>s+x,0) : null
    return {
      id, originalRank:index+1, total, average:total===null?null:total/9,
      maximum:total===null?null:Math.max(...scores),
      votes:complete ? positionsWon.filter(x=>x===id).length : null,
      prompts:prompts.map((p,i)=>({...p,rank:p.cosine===null?null:
        1+rows.filter(r=>r.prompts[i].cosine!==null && r.prompts[i].cosine!>p.cosine!).length})),
    }
  })
  const maximum=winner(stats.map(s=>s.maximum))
  const average=winner(stats.map(s=>s.average))
  const voting=winner(stats.map(s=>s.votes))
  const candidates=stats.map(s=>({...s,
    totalRank:s.total===null?null:1+stats.filter(t=>t.total!==null && t.total>s.total!).length,
    methodVotes:complete ? [maximum,average,voting].filter(id=>id===s.id).length : null,
  }))
  const majority=candidates.find(c=>(c.methodVotes ?? 0)>=2)?.id ?? null
  const unanimous=candidates.find(c=>c.methodVotes===3)?.id ?? null
  const original=rows.map(r=>r.id)
  const final=majority ? [...candidates].sort((a,b)=>b.methodVotes!-a.methodVotes! || a.originalRank-b.originalRank).map(c=>c.id) : original
  return {complete, candidates, positionsWon, maximum, average, voting, p9:positionsWon[8],
    majority, unanimous, original, final, selected:final[0], fallback:!majority,
    reason:!complete?'Incomplete coverage':!majority?'No majority':unanimous?'Unanimous agreement':'Two of three methods agree'}
}
export type Decision=ReturnType<typeof decide>
