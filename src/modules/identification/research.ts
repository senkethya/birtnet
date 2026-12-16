import { checkUnit, type Match } from './service'

export const counts = [5, 10, 20, 50, 100, 623]
export type Method = 'taxonomy' | 'characteristic' | 'reference' | 'three' | 'five'
export type Representation = 'prototype' | 'maximum' | 'mean'
export interface Reference<T = Float32Array> { index: number, referenceId: string, vector: T }
export interface Profile {
  id: string
  scientificName: string
  descriptions: Record<string, string[]>
  characteristic: Float32Array
  references: Reference[]
}

function cosine(image: Float32Array, vector: Float32Array) {
  let score = 0
  for (let i = 0; i < image.length; i++) score += image[i] * vector[i]
  return score
}

function compare(image: Float32Array, references: Reference[]) {
  return references.map(r => ({ index: r.index, referenceId: r.referenceId, score: cosine(image, r.vector) }))
}

export function aggregate(image: Float32Array, references: Reference[], individual = compare(image, references)) {
  const n = references.length
  if ((n !== 3 && n !== 5) || individual.length !== n) throw Error('Invalid reference count')
  const mean = individual.reduce((sum, r) => sum + r.score, 0) / n
  // q · normalize(centroid) = mean of the three dots divided by the centroid norm.
  let squared = 0
  for (let i = 0; i < image.length; i++) {
    const x = references.reduce((sum, r) => sum + r.vector[i], 0) / n
    squared += x * x
  }
  const norm = Math.sqrt(squared)
  if (!(norm > 1e-12)) throw Error('Undefined prototype')
  return { individual, mean, maximum: Math.max(...individual.map(r => r.score)), prototype: mean / norm }
}

export function measure(matches: Match[], image: Float32Array, profiles: Map<string, Profile>) {
  checkUnit(image)
  return matches.map(({ id, score }, i) => {
    const p = profiles.get(id)
    const individual = p ? compare(image, p.references) : []
    const analysis = p ? aggregate(image, p.references.slice(0, 3), individual.slice(0, 3)) : null
    const fiveAnalysis = p ? aggregate(image, p.references, individual) : null
    return {
      id, original: i + 1, taxonomy: score, covered: !!p,
      characteristic: p ? cosine(image, p.characteristic) : null,
      reference: analysis?.individual[0].score ?? null,
      referenceId: analysis?.individual[0].referenceId ?? null, analysis, fiveAnalysis,
    }
  })
}

export type Scores = ReturnType<typeof measure>

export type Architecture = 'H01' | 'H02' | 'H03'
export type Evidence = { taxonomy: number, characteristic: number, image: number }

export function hybridPlan(architecture: Architecture, configured: Evidence) {
  const { taxonomy: b, characteristic: c, image: r } = configured
  if (![b, c, r].every(x => Number.isFinite(x) && x >= 0 && x <= 1)) throw Error('Invalid weights')
  const total = b + c + r
  if (architecture === 'H03' && !total) throw Error('Empty blend')
  const effective = architecture === 'H03'
    ? { taxonomy: b / total, characteristic: c / total, image: r / total }
    : { taxonomy: (1 - c) * (1 - r), characteristic: architecture === 'H01' ? c * (1 - r) : c,
        image: architecture === 'H02' ? r * (1 - c) : r }
  const sequence = { H01: ['characteristic', 'image'], H02: ['image', 'characteristic'], H03: ['joint'] }
  const inputs = architecture === 'H03' ? configured : { characteristic: c, image: r }
  return { architecture, configured: inputs, effective, sequence: sequence[architecture] }
}

type Plan = ReturnType<typeof hybridPlan>

function blend(plan: Plan, b: number, c: number, r: number) {
  const w = plan.effective
  const contributions = { taxonomy: w.taxonomy * b, characteristic: w.characteristic * c, image: w.image * r }
  const { characteristic: wc, image: wr } = plan.configured
  if (plan.architecture === 'H01') {
    const intermediate = (1 - wc) * b + wc * c
    return { contributions, intermediate, combined: (1 - wr) * intermediate + wr * r }
  }
  if (plan.architecture === 'H02') {
    const intermediate = (1 - wr) * b + wr * r
    return { contributions, intermediate, combined: (1 - wc) * intermediate + wc * c }
  }
  return { contributions, intermediate: null, combined: contributions.taxonomy + contributions.characteristic + contributions.image }
}

export function rerank(scores: Scores, method: Method, k: number, weight: number,
  representation: Representation = 'prototype', plan?: Plan) {
  const sequential = plan && plan.architecture !== 'H03'
  const rows = scores.map(({ fiveAnalysis, ...row }) => {
    const shortlist = row.original <= k
    const three = method === 'three' ? row.analysis?.[representation] ?? null : null
    const five = method === 'five' ? fiveAnalysis?.[representation] ?? null : null
    const evidence = method === 'five' ? five : method === 'three' ? three : row[method]
    const combined = method !== 'taxonomy' && shortlist && evidence !== null
      ? (1 - weight) * row.taxonomy + weight * evidence : row.taxonomy
    const imageScore = five ?? three ?? row.reference
    const mix = plan && shortlist && row.characteristic !== null && imageScore !== null
      ? blend(plan, row.taxonomy, row.characteristic, imageScore) : null
    return { ...row, hybrid: plan?.architecture, imageScore, contributions: mix?.contributions ?? null,
      intermediate: sequential ? mix?.intermediate ?? row.taxonomy : null,
      intermediateRank: sequential ? row.original : null,
      analysis: method === 'five' ? fiveAnalysis : row.analysis, three, five, shortlist, combined: mix?.combined ?? combined, enhanced: row.original, movement: 0 }
  })
  // Stable sort only the covered species. Keep their original set of positions.
  const slots = rows.filter(row => row.shortlist && row.covered)
  if (sequential) {
    // Sort a copy for inspection. Both stages break ties in taxonomy order.
    const middle = [...slots].sort((a, b) => b.intermediate! - a.intermediate!)
    middle.forEach((row, i) => { row.intermediateRank = slots[i].original })
  }
  const ordered = [...slots].sort((a, b) => b.combined - a.combined)
  slots.forEach(({ original }, i) => {
    const row = ordered[i]
    rows[original - 1] = { ...row, enhanced: original, movement: row.original - original }
  })
  return rows
}

export type Prediction = ReturnType<typeof rerank>[number]
export type Column = 'original' | 'enhanced' | 'movement' | 'combined' | 'intermediate' | 'intermediateRank' | 'imageScore' | Method

export function displayRows(rows: Prediction[], limit: number, column: Column, ascending: boolean) {
  return rows.slice(0, limit).sort((a, b) => {
    const x = a[column], y = b[column]
    if (x === null || y === null) return Number(x === null) - Number(y === null)
    return ascending ? x - y : y - x
  })
}
