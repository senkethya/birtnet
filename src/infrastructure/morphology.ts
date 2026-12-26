import { vector, type ResearchData } from './research'
import { eligible } from './traitDrafts'
import { sha256 } from './release'
import { similarity } from '../modules/identification/attributes'

export const variants = ['A', 'B', 'C-mean', 'C-pool', 'D-mean', 'D-pool'] as const
export type Variant = typeof variants[number]
export const groups = ['head', 'upper', 'under', 'tail', 'overall'] as const
type Region = typeof groups[number]
interface Row {
  atoms: { part: string, prompt: string, appearance: 'general' | 'male' | 'female' | 'juvenile', scored: boolean, region: Region }[]
  prompts: Record<'A' | 'B' | 'C' | 'D', string[]>
  regions: Region[]
}
export const templates = ['bareGroup', 'commonName', 'bodied', 'shaped', 'likeBody', 'bodyShape'] as const
export type Probe = {
  mode: 'anatomy' | 'type' | 'text' | 'mean'
  level: 'general' | 'specific'
  template: typeof templates[number]
}
export const control: Probe = { mode: 'anatomy', level: 'general', template: 'bareGroup' }

export interface Morphology {
  experiments?: Record<string, Record<string, string[]>>
  birdTypes?: Record<string, { general: Record<string, string>, specific: Record<string, string> }>
  tokens: Record<string, number>
  rows: Record<string, Row>
  vectors: Record<string, Float32Array>
  version: string
  source: string
  dataset: string
  asset: string
}

const checksum = '1f9ad73232c965f0f5089c03b5b48a29b8f6aa6835e37b1a9b1cc3e604b629f3'

const birdTypeChecksum = '2ebc97a3d9b5eb2c0658d7d71305562d2c5c26895f729a154d51a2403a9954c3'

export type BundleIssue = 'json' | 'draft' | 'editor' | 'version' | 'checksum' | 'model' | 'catalogue' | 'read'
export class BundleError extends Error {
  constructor(readonly issue: BundleIssue) { super(issue) }
}

export async function loadMorphology(file: Blob, base: ResearchData): Promise<Morphology> {
  if (file.size > 8_000_000) throw new BundleError('version')
  const bytes = await file.arrayBuffer()
  let pack
  try { pack = JSON.parse(new TextDecoder().decode(bytes)) }
  catch { throw new BundleError('json') }
  if (pack?.species) throw new BundleError('draft')
  if (pack?.payload || pack?.entries) throw new BundleError('editor')
  if (!['V06.1', 'V06.3'].includes(pack?.version)) throw new BundleError('version')
  const expected = pack.version === 'V06.3' ? birdTypeChecksum : checksum
  if (await sha256(bytes) !== expected) throw new BundleError('checksum')
  if (pack.revision !== base.meta.revision) throw new BundleError('model')
  const ids = Object.keys(pack.rows)
  if (ids.length !== 28 || ids.some(id => !base.byId.has(id) || !eligible.has(id)) ||
      [...base.profiles.values()].some(p => p.references.length && !pack.rows[p.id])) {
    throw new BundleError('catalogue')
  }
  for (const key in pack.vectors) pack.vectors[key] = vector(pack.vectors[key])
  return pack
}

export function compatibleControl(pack: Morphology, expanded?: ResearchData) {
  return expanded && expanded.characteristics.asset === pack.asset &&
    expanded.characteristics.review === pack.source &&
    expanded.profiles.size === Object.keys(pack.rows).length &&
    Object.keys(pack.rows).every(id => expanded.profiles.get(id)?.characteristic) ? expanded : undefined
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

export function morphologyData(pack: Morphology, base: ResearchData, variant: Variant, probe: Probe = control): ResearchData {
  const anatomy = probe.mode === 'anatomy'
  const label = anatomy ? variant : [probe.mode, probe.level, probe.template].join('/')
  const experiment = anatomy ? undefined : pack.experiments?.[label]
  if (!anatomy && !experiment) throw Error('Missing V06.3 vocabulary')
  // V06 supplies its own characteristics. Only inherit the frozen image references.
  const profiles: ResearchData['profiles'] = new Map()
  for (const [id, row] of Object.entries(pack.rows)) {
    const prompts = experiment ? experiment[id] : row.prompts[variant[0] as keyof Row['prompts']]
    const characteristic = centroid(prompts.map(p => pack.vectors[p]), anatomy && variant.endsWith('pool'))
    profiles.set(id, { id, scientificName: base.byId.get(id)!.scientificName,
      references: base.profiles.get(id)?.references ?? [], characteristic, descriptions: { general: prompts } })
  }
  return { ...base, profiles, characteristics: { version: pack.version + ' ' + label,
    asset: pack.experiments ? birdTypeChecksum : checksum, checksum: pack.dataset, review: pack.source } }
}

export function traitRank(data: ResearchData, image: Float32Array, id: string) {
  const scores = [...data.profiles.values()].flatMap(p => p.characteristic
    ? [{ id: p.id, score: similarity(image, p.characteristic) }] : [])
  scores.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
  const i = scores.findIndex(r => r.id === id)
  return i < 0 ? undefined : { score: scores[i].score, rank: i + 1 }
}
