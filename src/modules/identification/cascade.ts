import { globalScore, type Prediction } from './research'

export const cascades = ['C01', 'C02', 'C03', 'C04'] as const
export type Cascade = typeof cascades[number]
export type Limits = [number, number, number]
type Step = { rank: number, score: number | null, kept: boolean }
type Trace = { second: Step | null, third: Step | null, finalRank: number | null,
  reason: 'retrievalCut' | 'middleCut' | 'finalCut' | 'survived' }

function layer(active: Prediction[], limit: number, independent: boolean,
  evidence: (row: Prediction) => number | null) {
  const candidates = active.map(row => ({ row, score: evidence(row) }))
  const ordered = candidates.filter(x => x.score !== null)
    .sort((a, b) => b.score! - a.score! || a.row.original - b.row.original)
  // Unresolved rows occupy their own slots and bypass the retention cut.
  let slot = 0
  const ranked = independent ? candidates.map(x => x.score === null ? x : ordered[slot++]) : ordered
  const steps = new Map<string, Step>()
  const kept: string[] = []
  ranked.forEach(({ row, score }, index) => {
    const retain = index < limit || score === null
    steps.set(row.id, { rank: index + 1, score, kept: retain })
    if (retain) kept.push(row.id)
  })
  return { steps, kept }
}

export function cascade(rows: Prediction[], architecture: Cascade, requested: Limits) {
  const [k, m, n] = requested
  if (!requested.every(Number.isInteger) || n < 1 || n > m || m > k || k > rows.length)
    throw Error('Invalid cascade counts')
  const independent = architecture === 'C01' || architecture === 'C02'
  const imagesFirst = architecture === 'C01' || architecture === 'C03'
  const initial = [...rows].sort((a, b) => a.original - b.original).slice(0, k)
  function evidence(row: Prediction, last: boolean) {
    const image = row.imageScore, trait = row.characteristic
    if (independent) return imagesFirst !== last ? image : trait
    return globalScore('P02', { taxonomy: 1, characteristic: 1, image: 1 }, row.taxonomy,
      last || !imagesFirst ? trait : null, last || imagesFirst ? image : null, null, null).combined
  }
  const middle = layer(initial, m, independent, row => evidence(row, false))
  const byId = new Map(initial.map(row => [row.id, row]))
  const final = layer(middle.kept.map(id => byId.get(id)!), n, independent, row => evidence(row, true))
  const ranks = new Map(final.kept.map((id, i) => [id, i + 1]))
  const traces: Record<string, Trace> = {}
  const eliminated: string[] = []
  for (const { id } of rows) {
    const second = middle.steps.get(id) ?? null
    const third = final.steps.get(id) ?? null
    const finalRank = ranks.get(id) ?? null
    if (!finalRank) eliminated.push(id)
    traces[id] = { second, third, finalRank,
      reason: !second ? 'retrievalCut' : !third ? 'middleCut' : !finalRank ? 'finalCut' : 'survived' }
  }
  const populations = [initial.map(row => row.id), middle.kept, final.kept]
  return { architecture, scoring: independent ? 'independent' : 'cumulative',
    order: imagesFirst ? ['R', 'C'] : ['C', 'R'],
    missing: independent ? 'retain-unresolved-slots' : 'P02-equal-available',
    requested, actual: populations.map(ids => ids.length), populations, eliminated, traces } as const
}

export type Run = ReturnType<typeof cascade>
