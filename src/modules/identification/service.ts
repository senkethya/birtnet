import { isEligible } from './eligibility'

export const dimensions = 768

export interface Species {
  id: string
  englishName: string
  khmerName?: string
  scientificName: string
  policy?: string
  source?: string
  taxonomyStatus: 'MATCHED' | 'PENDING_REVIEW'
  occurrenceStatus: 'RECORDED' | 'POTENTIAL'
}

export interface Embeddings {
  species: Species[]
  vectors: Float32Array
}

export interface SpeciesRepository {
  load(): Promise<Embeddings>
}

export interface ImageEncoder {
  encode(pixels: Float32Array): Promise<Float32Array>
}

export type Match = Species & { score: number }

export function checkUnit(vector: Float32Array) {
  let squared = 0
  for (const value of vector) squared += value * value
  if (vector.length !== dimensions || !Number.isFinite(squared) || Math.abs(squared - 1) > 0.0001) {
    throw new Error('Invalid embedding')
  }
}

// Both inputs are checked unit vectors. Stable sort preserves manifest order on ties.
export function rankCandidates(image: Float32Array, { species, vectors }: Embeddings, includePotential = false,
  eligible = isEligible): Match[] {
  checkUnit(image)
  if (!species.length || vectors.length !== species.length * dimensions) {
    throw new Error('Invalid matrix')
  }
  const matches: Match[] = []
  for (const [row, bird] of species.entries()) {
    // Skip before scoring. Row still addresses the full, UUID-ordered matrix.
    if (!eligible(bird, includePotential)) continue
    let score = 0
    const offset = row * dimensions
    for (let i = 0; i < dimensions; i++) score += image[i] * vectors[offset + i]
    matches.push({ ...bird, score })
  }
  return matches.sort((a, b) => b.score - a.score)
}

export function rank(image: Float32Array, data: Embeddings, includePotential = false) {
  return rankCandidates(image, data, includePotential).slice(0, 5)
}

export class IdentificationService {
  constructor(private encoder: ImageEncoder, private data: Embeddings) {}

  async identify(pixels: Float32Array, includePotential = false, research = false,
    classifier?: (image: Float32Array) => Match[]) {
    const start = performance.now()
    const image = await this.encoder.encode(pixels)
    const inferenceMs = performance.now() - start
    if (import.meta.env.DEV && research) {
      return { matches: rankCandidates(image, this.data), image, inferenceMs }
    }
    return { matches: classifier ? classifier(image) : rank(image, this.data, includePotential), inferenceMs }
  }
}
