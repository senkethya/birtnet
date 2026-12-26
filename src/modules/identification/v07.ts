import { similarity } from './attributes'
import { checkUnit } from './service'

export const methods = ['F01', 'F02', 'F03', 'F04', 'G01', 'G02', 'G03', 'G04'] as const
export const focused = ['G05', 'G06', 'G07'] as const
export const allMethods = [...methods, ...focused, 'G08'] as const
export type Method = typeof allMethods[number]
export type Probe = { id: string, name: string, family: string, prompt: string, tokens: number, vector: Float32Array }
export type Probes = Partial<Record<Method, Probe[]>>
type Hit = { profile?: Method } & Omit<Probe, 'vector'> & { score: number, g02?: number, g06?: number, prompt06?: string, tokens06?: number }
export type Ranked = Hit & { rank: number }

function rank(hits: Hit[]): Ranked[] {
  return hits.sort((a,b) => b.score - a.score || a.family.localeCompare(b.family, 'en') || a.id.localeCompare(b.id))
    .map((hit, i) => ({ ...hit, rank: i + 1 }))
}

export function v07Ranking(image: Float32Array, probes: Probe[], genus: boolean) {
  checkUnit(image)
  const hits = rank(probes.map(({ vector, ...item }) => ({ ...item, score: similarity(image, vector) })))
  if (!genus) return { families: hits, genera: [] as Ranked[] }
  return familyMaxima(hits)
}

function familyMaxima(hits: Ranked[]) {
  // First occurrence is the maximum over all genera belonging to that family.
  const winners = new Map<string, Ranked>()
  for (const hit of hits) if (!winners.has(hit.family)) winners.set(hit.family, hit)
  return { families: rank([...winners.values()]), genera: hits }
}

export function scoreMethod(image: Float32Array, pack: Probes, method: Method) {
  const probes = pack[method === 'G08' ? 'G02' : method]
  if (!probes) throw Error('Missing probes')
  if (method !== 'G08') return v07Ranking(image, probes, method.startsWith('G'))
  checkUnit(image)
  const partners = new Map(pack.G06?.map(p => [p.id, p]))
  // Pair by catalogue UUID before maximizing within families. No vector pooling.
  const hits = probes.map(({ vector, ...item }) => {
    const partner = partners.get(item.id)
    if (!partner || partner.family !== item.family) throw Error('Missing G06 match for ' + item.name)
    const g02 = similarity(image, vector)
    const g06 = similarity(image, partner.vector)
    if (!Number.isFinite(g02) || !Number.isFinite(g06)) throw Error('Missing component score')
    return { ...item, g02, g06, prompt06: partner.prompt, tokens06: partner.tokens, score: (g02 + g06) / 2 }
  })
  return familyMaxima(rank(hits))
}

export type AdaptiveField = 'order' | 'family' | 'familyContext' | 'commonGroup' |
  'genusCommonGroups' | 'genus' | 'groupDescription'
export type Override = {
  familyId: string
  representation: 'G04' | 'G06' | 'G08' | 'F01'
  fields?: AdaptiveField[]
  groupDescription?: string[]
  order?: string
  familyContext?: string
  commonGroup?: string
  genusCommonGroups?: string[]
}
export type Adaptive = {
  version: string
  prepared?: Probes
  familyOverrides: Override[]
  genusOverrides: (Override & { genusId: string, genus: string })[]
}

export function adaptiveRanking(image: Float32Array, pack: Probes, config: Adaptive) {
  pack = config.prepared ?? pack
  const families = new Map(pack.F01?.map(p => [p.family, p.id]))
  const defaults = new Map(config.familyOverrides.map(o => [o.familyId, o.representation]))
  const genera = new Map(config.genusOverrides.map(o => [o.genusId, o]))
  if (!pack.G04 || !families.size || defaults.size !== config.familyOverrides.length ||
      genera.size !== config.genusOverrides.length ||
      [...defaults.keys()].some(id => !pack.F01?.some(f => f.id === id))) throw Error('Invalid adaptive profiles')
  // Resolve by identity before scoring. F01 votes once per family and never supplies a genus score.
  const selected = new Map<string, Method>()
  const direct = new Set<string>()
  for (const probe of pack.G04) {
    const family = families.get(probe.family)
    const override = genera.get(probe.id)
    if (!family || (override && (override.familyId !== family || override.genus !== probe.name))) {
      throw Error('Adaptive taxonomy mismatch')
    }
    const profile = override?.representation ?? defaults.get(family) ?? 'G04'
    if (profile === 'F01') direct.add(family)
    else selected.set(probe.id, profile)
    genera.delete(probe.id)
  }
  if (genera.size) throw Error('Unknown adaptive genus')
  const hits: Hit[] = []
  for (const profile of new Set(selected.values())) {
    for (const hit of scoreMethod(image, pack, profile).genera) {
      if (selected.get(hit.id) === profile) hits.push({ ...hit, profile })
    }
  }
  const result = familyMaxima(rank(hits))
  if (direct.size) {
    const votes = scoreMethod(image, pack, 'F01').families.filter(f => direct.has(f.id))
    result.families = familyMaxima(rank([...result.families, ...votes.map(f => ({ ...f, profile: 'F01' as const }))])).families
  }
  return result
}

export function familyMembers(family: string, birds: ReadonlyMap<string, {
  family: string, englishName: string, scientificName: string, khmerName?: string
}>, eligible: ReadonlySet<string>, matches: { id: string, score: number }[],
  characteristics: { id: string, characteristic: number | null }[]) {
  const b = new Map(matches.map(x => [x.id, x.score]))
  const c = new Map(characteristics.map(x => [x.id, x.characteristic]))
  return [...eligible].flatMap(id => {
    const bird = birds.get(id)
    if (bird?.family !== family) return []
    return [{ id, name: bird.englishName, scientificName: bird.scientificName, khmerName: bird.khmerName,
      B: b.get(id) ?? null, C: c.get(id) ?? null }]
  }).sort((x,y) => x.name.localeCompare(y.name, 'en'))
}
