import type { Hit } from './treeResearch'
import { similarity } from './attributes'

export interface Diagnostic {
  birdType: string
  characteristics: string[]
}
export interface Feature extends Diagnostic {
  text: string
  tokens: number
  vector: Float32Array
  version: string
  review: string
  source: string[]
}

export function p9Prompt({birdType, characteristics}: Diagnostic) {
  const type = birdType.trim()
  const parts = characteristics.map(s=>s.trim()).filter(Boolean)
  if (!type || !parts.length || parts.length > 2) return ''
  return 'an image of ' + (/^[aeiou]/i.test(type) ? 'an ' : 'a ') + type + ' with ' + parts.join(' and ') + '.'
}

// Official hits have already been filtered and stably ranked. Never backfill a missing row.
export function compareP9(hits: Hit[], image: Float32Array, features: ReadonlyMap<string,Feature>) {
  const shortlist = hits.slice(0,5).map(hit => {
    if (!hit.id || !Number.isFinite(hit.cosine)) throw Error('Missing R15.5 score')
    const f = features.get(hit.id)
    return {
      id:hit.id, rank:hit.rank, cosine:hit.cosine!, probability:hit.probability, source:hit.source,
      prompt:f?.text ?? null, version:f?.version ?? null, review:f?.review ?? null, references:f?.source,
      tokens:f?.tokens ?? null, p9:f ? similarity(image,f.vector) : null,
    }
  })
  const ranked = shortlist.filter(r=>r.p9 !== null).sort((a,b)=>b.p9!-a.p9!)
  const complete = ranked.length === 5
  const officialWinner = shortlist[0]?.id
  const winner = complete && ranked[0].p9 !== ranked[1].p9 ? ranked[0].id : null
  return {
    complete, covered:ranked.length, officialWinner, winner,
    agreement:winner ? winner === officialWinner : null,
    officialMargin:shortlist.length > 1 ? shortlist[0].cosine-shortlist[1].cosine : null,
    margin:complete ? ranked[0].p9!-ranked[1].p9! : null,
    rows:shortlist.map(r=>({...r,p9Rank:r.p9 === null ? null : ranked.findIndex(x=>x.p9===r.p9)+1})),
  }
}
export type P9Result = ReturnType<typeof compareP9>
export function outcome(result: P9Result, expected?: string) {
  if (!result.complete) return 'Incomplete characteristic coverage'
  if (!expected || !result.winner) return 'Identification uncertain'
  if (expected === result.officialWinner) return expected === result.winner ? 'Both methods correct' : 'Only BioCLIP correct'
  return expected === result.winner ? 'Only P9 correct' : 'Both incorrect'
}
