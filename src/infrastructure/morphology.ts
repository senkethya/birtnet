import { vector, type ResearchData } from './research'
import { sha256 } from './release'
import { similarity } from '../modules/identification/attributes'

export const variants = ['A', 'B', 'C-mean', 'C-pool', 'D-mean', 'D-pool'] as const
export type Variant = typeof variants[number]
export const groups = ['head', 'upper', 'under', 'tail', 'overall'] as const
type Region = typeof groups[number]
interface Row {
  atoms: { prompt: string, appearance: 'general' | 'male' | 'female' | 'juvenile', scored: boolean, region: Region }[]
  prompts: Record<'A' | 'B' | 'C' | 'D', string[]>
  regions: Region[]
}
export interface Morphology {
  rows: Record<string, Row>
  vectors: Record<string, Float32Array>
  version: string
  dataset: string
  asset: string
}

const checksum = '1f9ad73232c965f0f5089c03b5b48a29b8f6aa6835e37b1a9b1cc3e604b629f3'

export async function loadMorphology(file: Blob, base: ResearchData): Promise<Morphology> {
  const bytes = await file.arrayBuffer()
  if (await sha256(bytes) !== checksum) throw Error('Unexpected V06 bundle')
  const pack = JSON.parse(new TextDecoder().decode(bytes))
  if (pack.asset !== base.characteristics.asset || pack.source !== base.characteristics.review ||
      pack.revision !== base.meta.revision || Object.keys(pack.rows).length !== base.profiles.size ||
      Object.keys(pack.rows).some(id => !base.profiles.get(id)?.characteristic)) throw Error('V02 mismatch')
  for (const key in pack.vectors) pack.vectors[key] = vector(pack.vectors[key])
  return pack
}

export function centroid(vectors: Float32Array[], pool: boolean) {
  if (!vectors.length) throw Error('No evidence')
  const value = Float32Array.from(vectors[0], (_, i) => vectors.reduce((sum, v) => sum + v[i], 0) / vectors.length)
  // Keep the magnitude for a mean of individual cosines. Only pooling restores unit length.
  if (!pool) return value
  const length = Math.sqrt(similarity(value, value))
  if (!(length > 1e-12)) throw Error('No pooled direction')
  return value.map(x => x / length)
}

export function morphologyData(pack: Morphology, base: ResearchData, variant: Variant): ResearchData {
  const profiles = new Map(base.profiles)
  for (const [id, row] of Object.entries(pack.rows)) {
    const prompts = row.prompts[variant[0] as keyof Row['prompts']]
    const characteristic = centroid(prompts.map(p => pack.vectors[p]), variant.endsWith('pool'))
    profiles.set(id, { ...profiles.get(id)!, characteristic, descriptions: { general: prompts } })
  }
  return { ...base, profiles, characteristics: { version: pack.version + ' ' + variant,
    asset: checksum, checksum: pack.dataset, review: base.characteristics.review } }
}

export function traitRank(data: ResearchData, image: Float32Array, id: string) {
  const scores = [...data.profiles.values()].flatMap(p => p.characteristic
    ? [{ id: p.id, score: similarity(image, p.characteristic) }] : [])
  scores.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
  const i = scores.findIndex(r => r.id === id)
  return i < 0 ? undefined : { score: scores[i].score, rank: i + 1 }
}
