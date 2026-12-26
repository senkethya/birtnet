import type { Mapping } from './treeResearch'

export const scopes = ['Recorded Cambodia', 'Same family', 'Same genus', 'Official Top-10', 'Manual'] as const
export type Scope = typeof scopes[number]
export type NativeData = {
  model: string
  rows: Record<string, {
    name: string, scientific: string, family: string, genus: string, source: string,
    prompt: string, index: string | null, tokens: number | null
  }>
  presets: { id: string, base: string, scope: string, prompts: string[] }[]
  encoded: Record<string, { vector: string, tokens: number, source: string }>
}

export type Candidate = { id: string, cosine: number }
export function candidates(mapping: Mapping[], scores: Map<string, number>, data: NativeData,
  target: string, scope: Scope, manual: string[]) {
  const all = mapping.filter(r => r.policy === 'verifiedRecorded').map(({ id }) => {
    const cosine = scores.get(id)
    if (!data.rows[id] || cosine === undefined || !Number.isFinite(cosine)) throw Error('Invalid frozen scores')
    return { id, cosine }
  })
  const bird = data.rows[target]
  switch (scope) {
    case 'Same family': return all.filter(r => data.rows[r.id].family === bird.family)
    case 'Same genus': return all.filter(r => data.rows[r.id].genus === bird.genus)
    case 'Manual': return all.filter(r => manual.includes(r.id))
    case 'Official Top-10': {
      const ids = new Set(all.slice().sort((a,b) => b.cosine-a.cosine).slice(0,10).map(r => r.id))
      return all.filter(r => ids.has(r.id))
    }
    default: return all
  }
}

export function inspectNative(pool: Candidate[], target: string, cosine: number) {
  if (!Number.isFinite(cosine)) throw Error('Invalid cosine')
  const ranked = pool.map(row => row.id === target ? { id: target, cosine } : row)
    .sort((a,b) => b.cosine-a.cosine)
  const rival = ranked.find(r => r.id !== target)
  const rank = ranked.findIndex(r => r.id === target) + 1
  return { cosine, rank: rank || null, rival: rival ?? null,
    margin: rival ? cosine - rival.cosine : null }
}

export function nativeCosine(image: Float32Array, text: Float32Array) {
  if (image.length !== 768 || text.length !== 768) throw Error('Invalid dimensions')
  let score = 0
  for (let i=0; i<image.length; i++) score += image[i]*text[i]
  return score
}
