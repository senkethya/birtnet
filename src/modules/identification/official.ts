import { isEligible } from './eligibility'
import { checkUnit, dimensions, rankCandidates, type Embeddings, type Species } from './service'

interface Taxon {
  id: string
  scientificName: string
  index: number | null
  source?: string
  policy?: string
  lineage: string[]
}

interface Manifest {
  version?: string
  model: string
  tree: string
  scale: number
  rows: Taxon[]
}

export interface OfficialData extends Embeddings {
  version?: string
  coverage?: Coverage
  scale: number
  taxonomy: Map<string, string[]>
}

export type Scope = 'recorded' | 'potential' | 'all'
export type Coverage = Record<Scope, { count: number, experimental: number }>

export function inScope(policy: string | undefined, scope: Scope) {
  return scope === 'all' || policy === 'verifiedRecorded' ||
    (scope === 'potential' && (policy === 'potentialListed' || policy === 'potentialOnly'))
}

export function officialData(manifest: Manifest, bytes: ArrayBuffer, catalogue: Species[], revision: string): OfficialData {
  const { rows, scale } = manifest
  if (manifest.model !== revision || manifest.tree !== '5f2dc493b3dc0e544438a04038ab15faa646b749' ||
      !Number.isFinite(scale) || scale <= 0 || !rows.length || bytes.byteLength !== rows.length * dimensions * 4) {
    throw new Error('Incompatible TreeOfLife package')
  }
  const byId = new Map(catalogue.map(bird => [bird.id, bird]))
  const vectors = new Float32Array(bytes)
  const taxonomy = new Map<string, string[]>()
  const frozen = manifest.version === 'R15.5'
  const species = rows.map(({ id, scientificName, index, lineage, policy, source }, i) => {
    const bird = byId.get(id)
    const validIndex = frozen && source === 'generated_canonical'
      ? index === null
      : index !== null && Number.isInteger(index) && index > (rows[i - 1]?.index ?? -1)
    if (!bird || bird.scientificName !== scientificName || !validIndex || lineage.length !== 7 || lineage[2] !== 'Aves') {
      throw new Error('Invalid TreeOfLife mapping')
    }
    byId.delete(id)
    taxonomy.set(id, lineage)
    checkUnit(vectors.subarray(i * dimensions, (i + 1) * dimensions))
    if (!frozen) return bird
    if (!policy || !['verifiedRecorded','potentialOnly','potentialListed','unsupported','unresolved'].includes(policy) ||
        (source !== 'published' && source !== 'VERIFIED_SYNONYM' && source !== 'generated_canonical')) throw Error('Invalid baseline provenance')
    // Apply the frozen occurrence overlay only to this classifier.
    const occurrenceStatus = policy === 'verifiedRecorded' ? 'RECORDED'
      : inScope(policy, 'potential') ? 'POTENTIAL' : bird.occurrenceStatus
    return { ...bird, occurrenceStatus, policy, source } as Species
  })
  function measure(scope: Scope) {
    const pool = species.filter(b => frozen ? inScope(b.policy, scope) : isEligible(b, scope === 'potential'))
    return { count: pool.length, experimental: pool.filter(b => b.source === 'generated_canonical').length }
  }
  const coverage = { recorded: measure('recorded'), potential: measure('potential'), all: measure('all') }
  if (frozen && (byId.size || coverage.recorded.count !== 625 || coverage.potential.count !== 675 ||
      coverage.all.count !== 711 || coverage.all.experimental !== 36)) throw Error('Unexpected R15.5 coverage')
  return { species, vectors, taxonomy, scale, coverage, version: manifest.version }
}

// Filter before softmax, as in TreeOfLifeClassifier.apply_filter.
// Keep the cosine for BirdNet's visual match label alongside the conditional probability.
export function classify(image: Float32Array, data: OfficialData, potential: boolean | 'all' = false) {
  const scope = potential === 'all' ? 'all' : potential ? 'potential' : 'recorded'
  const ranked = rankCandidates(image, data, potential === true, (bird, include) =>
    bird.policy ? inScope(bird.policy, scope) : isEligible(bird, include))
  if (!ranked.length) throw new Error('No mapped candidates')
  const weights = ranked.map(row => Math.exp((row.score - ranked[0].score) * data.scale))
  const total = weights.reduce((a, b) => a + b, 0)
  const species = ranked.map((bird, i) => ({ ...bird, probability: weights[i] / total }))
  function aggregate(depth: number) {
    const groups = new Map<string, number>()
    for (const bird of species) {
      if (bird.probability <= 1e-9) continue
      const name = data.taxonomy.get(bird.id)!.slice(0, depth).join(' ')
      groups.set(name, (groups.get(name) ?? 0) + bird.probability)
    }
    return Array.from(groups, ([name, score]) => ({ name, score })).sort((a, b) => b.score - a.score)
  }
  return { species, order: aggregate(4), family: aggregate(5), genus: aggregate(6) }
}
