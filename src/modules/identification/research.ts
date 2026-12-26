import { checkUnit, type Match } from './service'

export const counts = [5, 10, 20, 50, 100, 623]
export type Method = 'taxonomy' | 'characteristic' | 'reference' | 'three' | 'five'
export type Representation = 'prototype' | 'maximum' | 'mean'
export interface Reference<T = Float32Array> { index: number, referenceId: string, vector: T }
export interface Profile {
  id: string
  scientificName: string
  encodedPrompt?: { text: string, tokens: number }
  descriptions: Record<string, string[]>
  characteristic: Float32Array | null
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
    const analysis = p && individual.length >= 3 ? aggregate(image, p.references.slice(0, 3), individual.slice(0, 3)) : null
    const fiveAnalysis = p && individual.length === 5 ? aggregate(image, p.references, individual) : null
    return {
      id, original: i + 1, taxonomy: score, covered: !!p,
      characteristic: p?.characteristic ? cosine(image, p.characteristic) : null,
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

export type Policy = 'P01' | 'P02' | 'P03' | 'P04'

function center(values: (number | null)[]) {
  const present = values.filter(n => n !== null)
  return present.length < 2 ? null : present.reduce((sum, x) => sum + x, 0) / present.length
}

export function globalScore(policy: Exclude<Policy, 'P01'>, weights: Evidence, b: number,
  c: number | null, r: number | null, meanC: number | null, meanR: number | null) {
  const { taxonomy, characteristic, image } = weights
  if (policy === 'P04') {
    const dc = c === null || meanC === null ? 0 : characteristic * (c - meanC)
    const dr = r === null || meanR === null ? 0 : image * (r - meanR)
    return { combined: b + dc + dr, contributions: { taxonomy: b, characteristic: dc, image: dr } }
  }
  const available = taxonomy + (c === null ? 0 : characteristic) + (r === null ? 0 : image)
  if (policy === 'P02' && (!available || (c === null && r === null))) {
    return { combined: b, contributions: { taxonomy: b, characteristic: 0, image: 0 } }
  }
  const scale = policy === 'P03' ? 100 : 1 / available
  const contributions = { taxonomy: scale * taxonomy * b,
    characteristic: scale * characteristic * (c ?? 0), image: scale * image * (r ?? 0) }
  return { contributions, combined: contributions.taxonomy + contributions.characteristic + contributions.image }
}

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
  representation: Representation = 'prototype', plan?: Plan, policy: Policy = 'P01', coefficient = .25) {
  if (policy !== 'P01' && plan?.architecture !== 'H03') throw Error('Global policies use joint evidence')
  const sequential = plan && plan.architecture !== 'H03'
  const rows = scores.map(({ fiveAnalysis, ...row }) => {
    const shortlist = row.original <= k
    const three = method === 'three' ? row.analysis?.[representation] ?? null : null
    const five = method === 'five' ? fiveAnalysis?.[representation] ?? null : null
    const evidence = method === 'five' ? five : method === 'three' ? three : row[method]
    const combined = method !== 'taxonomy' && shortlist && evidence !== null
      ? (1 - weight) * row.taxonomy + weight * evidence : row.taxonomy
    const imageScore = five ?? three ?? row.reference
    const mix = policy === 'P01' && plan && shortlist && row.characteristic !== null && imageScore !== null
      ? blend(plan, row.taxonomy, row.characteristic, imageScore) : null
    const w = plan?.effective
    const availableWeight = !w || !shortlist || policy === 'P04' ? null :
      w.taxonomy + (row.characteristic === null ? 0 : w.characteristic) + (imageScore === null ? 0 : w.image)
    const contributions = mix?.contributions ?? (plan?.architecture === 'H03' && shortlist ? { taxonomy: row.taxonomy, characteristic: 0, image: 0 } : null)
    let covered = method === 'taxonomy' ? row.covered : evidence !== null
    if (plan) covered = policy === 'P01'
      ? row.characteristic !== null && imageScore !== null
      : row.characteristic !== null || imageScore !== null
    return { ...row, covered, hybrid: plan?.architecture, imageScore, contributions, availableWeight, displaced: false,
      policy: plan ? policy : null, sources: 1 + Number(row.characteristic !== null) + Number(imageScore !== null),
      intermediate: sequential ? mix?.intermediate ?? row.taxonomy : null,
      intermediateRank: sequential ? row.original : null,
      analysis: method === 'five' ? fiveAnalysis : row.analysis, three, five, shortlist, combined: mix?.combined ?? combined, enhanced: row.original, movement: 0 }
  })
  if (plan && policy !== 'P01') {
    const head = rows.slice(0, k)
    const meanC = center(head.map(row => row.characteristic))
    const meanR = center(head.map(row => row.imageScore))
    const weights = policy === 'P04' ? { taxonomy: 1, characteristic: coefficient, image: coefficient } : plan.effective
    for (const row of head) {
      Object.assign(row, globalScore(policy, weights, row.taxonomy, row.characteristic, row.imageScore, meanC, meanR))
    }
    head.sort((a, b) => b.combined - a.combined || a.original - b.original)
    head.forEach((row, i) => {
      row.enhanced = i + 1
      row.movement = row.original - row.enhanced
      row.displaced = !row.covered && row.movement < 0
    })
    return head.concat(rows.slice(k))
  }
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
