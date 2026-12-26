import { initialFilters, normalizeName, type Bird } from './catalogue'
import names from '../../../data/taxonomy-names.json'

export type Level = 'family' | 'genus'
type Labels = { en?: string, km?: string }
const translations: Record<string, Labels> = names.names
export type Group = {
  id: string
  scientific: string
  familyId: string
  members: Bird[]
  recorded: number
  potential: number
}

export function common(group: Group, language: 'en' | 'km') {
  const own = translations[group.id]
  const family = translations[group.familyId]
  return own?.[language] || own?.en || family?.[language] || family?.en || group.scientific
}

export function groupName(group: Group, language: 'en' | 'km') {
  const label = common(group, language)
  return group.scientific === label ? label : group.scientific + ' (' + label + ')'
}

export function matchesGroup(group: Group, query: string) {
  return [group.scientific, common(group,'en'), common(group,'km')]
    .some(label => normalizeName(label).includes(normalizeName(query)))
}

export function taxonomy(birds: Bird[]) {
  const family = new Map<string, Group>()
  const genus = new Map<string, Group>()
  for (const bird of birds) {
    const { familyId, genusId, genus: scientific } = bird
    if (!familyId || !genusId || !scientific) throw Error('Missing catalogue taxonomy')
    for (const [map, id, name] of [[family, familyId, bird.family], [genus, genusId, scientific]] as const) {
      const group: Group = map.get(id) ?? { id, scientific: name, familyId, members: [], recorded: 0, potential: 0 }
      if (group.scientific !== name || group.familyId !== familyId) throw Error('Conflicting catalogue taxonomy')
      group.members.push(bird)
      if (bird.occurrence === 'RECORDED') group.recorded++
      else group.potential++
      map.set(id, group)
    }
  }
  return { family, genus }
}
export type Taxonomy = ReturnType<typeof taxonomy>

export function relatives(bird: Bird, index: Taxonomy) {
  const genus = index.genus.get(bird.genusId!)!
  const family = index.family.get(bird.familyId!)!
  return {
    genus, family,
    sameGenus: genus.members.filter(row => row.id !== bird.id),
    otherFamilyMembers: family.members.filter(row => row.genusId !== bird.genusId).slice(0,6),
  }
}

export function directoryLink(filters: Partial<typeof initialFilters>, id?: string) {
  const params = new URLSearchParams()
  for (const key of Object.keys(initialFilters) as (keyof typeof initialFilters)[]) {
    const value = filters[key]
    if (value && value !== initialFilters[key]) params.set(key, value)
  }
  return '#directory' + (id ? '/' + id : '') + (params.size ? '?' + params : '')
}

export function readFilters(search: string, index: Taxonomy) {
  const params = new URLSearchParams(search)
  const family = params.get('family') ?? ''
  const genus = params.get('genus') ?? ''
  const occurrence = params.get('occurrence') ?? ''
  const photos = params.get('photos') ?? ''
  return {
    query: params.get('query') ?? '',
    family: index.family.has(family) ? family : '',
    genus: !family || !index.family.has(family) || index.genus.get(genus)?.familyId === family
      ? index.genus.has(genus) ? genus : '' : '',
    occurrence: ['RECORDED','POTENTIAL'].includes(occurrence) ? occurrence : '',
    photos: ['with','without'].includes(photos) ? photos : '',
    sort: params.get('sort') === 'alphabetical' ? 'alphabetical' : 'taxonomy',
  }
}
