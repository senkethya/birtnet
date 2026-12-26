import { similarity } from './attributes'
import type { Profile, Scores } from './research'

export const cutoffs = [1, 3, 5, 10, 20] as const
export type Candidate = { id: string, family: string, score: number }
type Catalogue = ReadonlyMap<string, { family: string }>

export function rankRetrieval(candidates: Candidate[], expected?: { id: string, family: string }) {
  // Inputs are independent scores. Never break characteristic ties with a taxonomy score.
  const species = [...candidates].sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
  const contributors = new Map<string, string[]>()
  for (const bird of species) {
    if (!contributors.has(bird.family)) contributors.set(bird.family, [])
    contributors.get(bird.family)!.push(bird.id)
  }
  // First occurrence in descending score order is the family's maximum.
  const families = [...contributors].map(([family, ids]) => ({
    family, maximum: species.find(s => s.family === family)!.score, count: ids.length, ids,
    top: [5, 10, 20].map(k => species.slice(0, k).filter(s => s.family === family).length),
  }))
  const rank = species.findIndex(s => s.id === expected?.id) + 1
  const first = species.findIndex(s => s.family === expected?.family) + 1
  const familyRank = families.findIndex(f => f.family === expected?.family) + 1
  const score = species[rank - 1]?.score
  const best = rank ? species.findIndex(s => s.score === score) + 1 : null
  const worst = rank ? species.filter(s => s.score >= score).length : null
  const metrics = !expected ? null : {
    rank: rank || null, best, worst, first: first || null, familyRank: familyRank || null,
    familyAccuracy: familyRank ? Number(familyRank === 1) : null,
    at: cutoffs.map(k => {
      const head = species.slice(0, k)
      return {
        k, recall: rank ? Number(rank <= k) : null,
        certain: worst ? Number(worst <= k) : null, possible: best ? Number(best <= k) : null,
        purity: first ? head.filter(s => s.family === expected.family).length / head.length : null,
        familyHit: first ? Number(first <= k) : null,
        familyRecall: familyRank ? Number(familyRank <= k) : null,
      }
    }),
  }
  return { species, families, metrics }
}

export function characteristicCandidates(profiles: ReadonlyMap<string, Pick<Profile, 'characteristic'>>,
  image: Float32Array, eligible: ReadonlySet<string>, catalogue: Catalogue) {
  const candidates: Candidate[] = []
  for (const [id, { characteristic }] of profiles) {
    if (!eligible.has(id) || !characteristic || characteristic.length !== image.length) continue
    const family = catalogue.get(id)?.family
    if (!family) throw Error('Missing family')
    // Preserve the active representation, including means of individual cosines.
    const score = similarity(image, characteristic)
    if (Number.isFinite(score)) candidates.push({ id, family, score })
  }
  return candidates
}

export function compareRetrieval(candidates: Candidate[], scores: Pick<Scores[number], 'id' | 'taxonomy'>[],
  catalogue: Catalogue, expected?: { id: string, family: string }) {
  const traits = rankRetrieval(candidates, expected)
  const ids = new Set(candidates.map(c => c.id))
  const full = scores.map(({ id, taxonomy }) => {
    const family = catalogue.get(id)?.family
    if (!family || !Number.isFinite(taxonomy)) throw Error('Missing family or taxonomy score')
    return { id, family, score: taxonomy }
  })
  return {
    traits, matched: rankRetrieval(full.filter(s => ids.has(s.id)), expected),
    full: rankRetrieval(full, expected),
  }
}

// Historical replay accepts precomputed characteristic scores.
export function retrieval(scores: Pick<Scores[number], 'id' | 'taxonomy' | 'characteristic'>[],
  catalogue: Catalogue, expected?: { id: string, family: string }) {
  const candidates: Candidate[] = []
  for (const { id, characteristic } of scores) {
    if (characteristic === null) continue
    if (!Number.isFinite(characteristic)) throw Error('Invalid characteristic score')
    const family = catalogue.get(id)?.family
    if (!family) throw Error('Missing family')
    candidates.push({ id, family, score: characteristic })
  }
  return compareRetrieval(candidates, scores, catalogue, expected)
}
