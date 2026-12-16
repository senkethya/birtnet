import { checkUnit, type Match } from './service'

export const counts = [5, 10, 20, 50, 100, 623]
export type Method = 'taxonomy' | 'characteristic' | 'reference'
export interface Profile {
  id: string
  scientificName: string
  index: number
  referenceId: string
  descriptions: Record<string, string[]>
  characteristic: Float32Array
  reference: Float32Array
}

function cosine(image: Float32Array, vector: Float32Array) {
  let score = 0
  for (let i = 0; i < image.length; i++) score += image[i] * vector[i]
  return score
}

export function measure(matches: Match[], image: Float32Array, profiles: Map<string, Profile>) {
  checkUnit(image)
  return matches.map(({ id, score }, i) => {
    const p = profiles.get(id)
    return {
      id, original: i + 1, taxonomy: score, covered: !!p,
      characteristic: p ? cosine(image, p.characteristic) : null,
      reference: p ? cosine(image, p.reference) : null,
      referenceId: p?.referenceId ?? null,
    }
  })
}

export type Scores = ReturnType<typeof measure>

export function rerank(scores: Scores, method: Method, k: number, weight: number) {
  const rows = scores.map(row => {
    const shortlist = row.original <= k
    const evidence = row[method]
    const combined = method !== 'taxonomy' && shortlist && evidence !== null
      ? (1 - weight) * row.taxonomy + weight * evidence : row.taxonomy
    return { ...row, shortlist, combined, enhanced: row.original, movement: 0 }
  })
  // Stable sort only the covered species. Keep their original set of positions.
  const slots = rows.filter(row => row.shortlist && row.covered)
  const ordered = [...slots].sort((a, b) => b.combined - a.combined)
  slots.forEach(({ original }, i) => {
    const row = ordered[i]
    rows[original - 1] = { ...row, enhanced: original, movement: row.original - original }
  })
  return rows
}

export type Prediction = ReturnType<typeof rerank>[number]
export type Column = 'original' | 'enhanced' | 'movement' | 'combined' | Method

export function displayRows(rows: Prediction[], limit: number, column: Column, ascending: boolean) {
  return rows.slice(0, limit).sort((a, b) => {
    const x = a[column], y = b[column]
    if (x === null || y === null) return Number(x === null) - Number(y === null)
    return ascending ? x - y : y - x
  })
}
