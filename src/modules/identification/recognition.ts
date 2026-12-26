import type { Bird } from '../bird/catalogue'
import { adaptiveRanking, scoreMethod, type Adaptive, type Method, type Probes } from './v07'
import type { Match } from './service'
import type { Profile } from './research'
import { characteristicCandidates } from './retrieval'

export type Recognition = Method | 'Adaptive' | 'R11 priority-expanded'
export type Evidence = { score: number, prompt?: string, tokens?: number, profile?: string,
  prompt06?: string, tokens06?: number, g02?: number, g06?: number, name?: string }
export type Row = { id: string, name: string, family: string, bird?: Bird, values: Record<string, Evidence> }

export function taxonomicRows(image: Float32Array, probes: Probes, config: Adaptive | undefined,
  methods: Recognition[], priority?: Adaptive) {
  const families = new Map<string, Row>()
  const genera = new Map<string, Row>()
  for (const method of methods) {
    const ranking = method === 'Adaptive' ? config && adaptiveRanking(image, probes, config)
      : method === 'R11 priority-expanded' ? priority && adaptiveRanking(image, probes, priority)
      : scoreMethod(image, probes, method)
    if (!ranking) continue
    for (const level of ['families', 'genera'] as const) {
      const rows = level === 'families' ? families : genera
      for (const hit of ranking[level]) {
        const family = hit.family
        const id = level === 'families' ? family : hit.id
        const name = level === 'families' ? family : hit.name
        const row: Row = rows.get(id) ?? { id, name, family, values: {} }
        const custom = method === 'R11 priority-expanded' &&
          priority?.genusOverrides.some(rule => rule.genusId === hit.id && rule.fields)
        row.values[method] = { ...hit, profile: custom ? 'custom' : hit.profile ?? method }
        rows.set(id, row)
      }
    }
  }
  return { families: [...families.values()], genera: [...genera.values()] }
}

export function orderRows(rows: Row[], key: string, descending = true) {
  return [...rows].sort((a,b) => {
    const x = a.values[key]?.score, y = b.values[key]?.score
    if (x == null || y == null) return Number(x == null) - Number(y == null) || a.name.localeCompare(b.name)
    return (descending ? y - x : x - y) || a.family.localeCompare(b.family, 'en') || a.id.localeCompare(b.id)
  })
}

export function speciesRows(image: Float32Array, matches: Match[], eligible: ReadonlySet<string>,
  birds: Map<string, Bird>, datasets: Record<string, Map<string, Profile>>) {
  const rows = new Map<string, Row>()
  for (const id of eligible) {
    const bird = birds.get(id)!
    rows.set(id, { id, name: bird.englishName, family: bird.family, bird, values: {} })
  }
  for (const { id, score } of matches) {
    const row = rows.get(id)
    if (row && Number.isFinite(score)) row.values.B = { score }
  }
  for (const [key, profiles] of Object.entries(datasets)) {
    for (const { id, score } of characteristicCandidates(profiles, image, eligible, birds)) {
      const profile = profiles.get(id)!
      rows.get(id)!.values[key] = { score, prompt: profile.encodedPrompt?.text ?? profile.descriptions.general.join('\n'),
        tokens: profile.encodedPrompt?.tokens }
    }
  }
  return [...rows.values()]
}

export function candidates(rows: Row[], scope: string, family: string, limit: number, genus = '') {
  if (scope === 'family' || scope === 'genus' || scope === 'union') {
    // Species rows are keyed by UUID. A single pass retains overlapping members once.
    return rows.filter(row => (scope !== 'genus' && row.family === family) ||
      (scope !== 'family' && !!genus && row.bird?.scientificName.split(' ')[0] === genus))
  }
  if (scope === 'all') return rows
  return orderRows(rows.filter(row => row.values[scope]), scope).slice(0, limit)
}
