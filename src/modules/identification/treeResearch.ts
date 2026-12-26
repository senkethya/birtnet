import type { Bird } from '../bird/catalogue'
import type { Row } from './recognition'
import type { Status } from './pipeline'

export const levels = ['order','family','genus','species'] as const
export type Level = typeof levels[number]
export type TreeScope = 'baseline' | 'potential' | 'all' | 'recorded' | 'catalogue' | 'matched' | 'global'
export function frozenScope(scope: TreeScope) {
  return scope === 'baseline' || scope === 'potential' || scope === 'all'
}
export type Mapping = { index: number | null, policy?: string, source?: string, id: string, lineage: string[], scientificName: string }
export type Package = { tree: string, model: string, scale: number, rows: Mapping[] }
type Entry = { name: string, probability: number }
export type Hit = Entry & { path: string, rank: number, cosine?: number, common?: string, id?: string,
  source?: string, count?: number, contributors?: Entry[] }
export type Ranking = Record<Level,{ count: number, rows: Hit[] }>
export type Label = [string[], string]
export type TreeSummary = { level: Level, top?: Hit, target?: string, rank?: number, status?: Status, score?: number }

export function matchedRows(rows: Row[], method: string, mapping: Mapping[]) {
  const ids = new Set(mapping.map(r => r.id))
  return rows.filter(r => ids.has(r.id) && Number.isFinite(r.values[method]?.score))
}

// Same learned scale, filtered softmax and ancestor cutoff as R12. Global mode
// retains the first 100 and every mapped taxon's true rank for later inspection.
export function treeRanking(scores: Float64Array, labels: Label[], mapping: Mapping[], scale: number, global = false): Ranking {
  if (scores.length !== labels.length || !Number.isFinite(scale) || scale <= 0) throw Error('Invalid taxonomy')
  const ids = new Map(mapping.map((r,i) => [global ? r.index : i, r.id]))
  const sorted = Uint32Array.from(scores.keys()).sort((a,b) => scores[b] - scores[a])
  const weights = scores.map(score => Math.exp((score - scores[sorted[0]]) * scale))
  const total = weights.reduce((sum,x) => sum+x,0)
  if (scores.length && !Number.isFinite(total)) throw Error('Invalid scores')
  const species: Hit[] = []
  const groups = [new Map<string,Hit>(), new Map<string,Hit>(), new Map<string,Hit>()]
  for (const [position, i] of sorted.entries()) {
    const probability = weights[i] / total
    const id = ids.get(i)
    const keep = !global || position < 100 || !!id
    if (!keep && probability <= 1e-9) continue
    const [lineage, common] = labels[i]
    const name = lineage.slice(-2).join(' ')
    if (keep) species.push({ name, id, common, source: global ? undefined : mapping[i]?.source, probability, cosine: scores[i], rank: position+1, path: lineage.join(' ') })
    if (probability <= 1e-9) continue
    for (let j=0; j<3; j++) {
      const path = lineage.slice(0, j+4).join(' ')
      let hit = groups[j].get(path)
      if (!hit) {
        hit = { name: lineage[j+3], path, probability: 0, rank: 0, count: 0, contributors: [] }
        groups[j].set(path, hit)
      }
      hit.probability += probability
      hit.count!++
      if (!global || hit.count! <= 25) hit.contributors!.push({ name, probability })
    }
  }
  function aggregate(index: number) {
    const mapped = new Set(mapping.map(r => r.lineage.slice(0,index+4).join(' ')))
    const ranked = [...groups[index].values()].sort((a,b) => b.probability-a.probability)
    const rows = ranked.filter((hit,i) => {
      hit.rank = i+1
      return !global || i < 100 || mapped.has(hit.path)
    })
    return { count: ranked.length, rows }
  }
  return { species: { count: scores.length, rows: species }, order: aggregate(0), family: aggregate(1), genus: aggregate(2) }
}

export function evaluateTree(ranking: Ranking, mapping: Mapping[], expected?: Bird): TreeSummary[] {
  const target = mapping.find(r => r.id === expected?.id)
  const retained = expected && ranking.species.rows.some(row => row.id === expected.id)
  return levels.map((level,i) => {
    const { rows } = ranking[level]
    const result = { level, top: rows[0] }
    if (!expected) return result
    const path = target?.lineage.slice(0,i+4).join(' ')
    const match = rows.find(row => row.path === path)
    const status = !target ? 'unavailable' : match ? match.rank === 1 ? 'correct' : 'incorrect'
      : !retained && level === 'species' ? 'excluded' : 'unavailable'
    return { ...result, target: target ? level === 'species' ? target.lineage.slice(-2).join(' ') : target.lineage[i+3]
      : level === 'species' ? expected.scientificName : level === 'genus' ? expected.scientificName.split(' ')[0] : expected[level],
      rank: match?.rank, score: match?.probability, status }
  })
}
