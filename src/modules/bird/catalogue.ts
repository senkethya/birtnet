export interface GalleryPhoto {
  id: string
  thumbnail: string
  preview: string
  large: string
  rights: { photographer: string | null, copyright: string | null, license: string | null }
}

export interface Bird {
  gallery: GalleryPhoto[]
  order: string
  historicalScientific: string[]
  overview: Partial<Record<'en' | 'km', string>>
  id: string
  englishName: string
  scientificName: string
  khmerName?: string
  khmerAlternatives?: string[]
  aliases: string[]
  familyId?: string
  genusId?: string
  genus?: string
  family: string
  sequence: number
  occurrence: 'RECORDED' | 'POTENTIAL'
  thumbnail?: string
  credit?: string
  iucn?: string
}

export interface BirdRepository {
  load(): Promise<Bird[]>
}

export const initialFilters = { query: '', family: '', genus: '', occurrence: '', photos: '', sort: 'taxonomy' }

export function normalizeName(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/['’]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
}

export function findBirds(birds: Bird[], filters: typeof initialFilters, matchingTaxa?: Set<string>) {
  const query = normalizeName(filters.query)
  const matches = birds.filter(function matchesFilters(bird) {
    if (filters.family && bird.familyId !== filters.family) return false
    if (filters.genus && bird.genusId !== filters.genus) return false
    if (filters.occurrence && bird.occurrence !== filters.occurrence) return false
    if (filters.photos && Boolean(bird.thumbnail) !== (filters.photos === 'with')) return false
    if (matchingTaxa?.has(bird.familyId!) || matchingTaxa?.has(bird.genusId!)) return true
    const names = [bird.englishName, bird.scientificName, bird.khmerName ?? '', ...(bird.khmerAlternatives ?? []), ...bird.aliases, ...bird.historicalScientific]
    return !query || names.some(name => normalizeName(name).includes(query))
  })
  return matches.sort(filters.sort === 'alphabetical'
    ? (a, b) => a.englishName.localeCompare(b.englishName, 'en')
    : (a, b) => a.sequence - b.sequence)
}
