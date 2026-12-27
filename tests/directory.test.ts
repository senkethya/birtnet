import { describe, expect, test } from 'vitest'
import { allowedPhoto, projectBirds } from '../scripts/data/directory'
import { readBirds } from '../src/infrastructure/catalogue'
import { findBirds, initialFilters } from '../src/modules/bird/catalogue'
import master from '../data/master/birds.json'

const birds = readBirds(projectBirds(master))
const ids = birds.map(bird => bird.id)

function search(query: string, rows = birds) {
  return findBirds(rows, { ...initialFilters, query }).map(bird => bird.englishName)
}

describe('directory catalogue', () => {
  test('uses the complete catalogue independently of AI eligibility', () => {
    expect(birds).toHaveLength(711)
    expect(birds.every(bird => !bird.iucn)).toBe(true)
    expect(birds.filter(bird => bird.khmerName)).toHaveLength(634)
    expect(search('ជើងទៀនចំពុះង')).toEqual(['Pied Avocet'])
    expect(birds.filter(bird => bird.khmerAlternatives?.length)).toHaveLength(36)
    expect(findBirds(birds, { ...initialFilters, occurrence: 'RECORDED' })).toHaveLength(658)
    expect(findBirds(birds, { ...initialFilters, occurrence: 'POTENTIAL' })).toHaveLength(53)
    expect(findBirds(birds, { ...initialFilters, family: master.families.find(f => f.scientificName === 'Anatidae')!.id })).toHaveLength(13)
  })

  test('searches normalized English, scientific and historical names', () => {
    expect(search('ចចាតក្រឹម')).toContain('Common Kingfisher')
    expect(search('គ្រលែងវែក')).toContain('Cotton Pygmy-Goose')
    expect(search('ពពេចថ្មធំ')).toEqual([])
    expect(search('  COMMON kingFISHER ')).toEqual(['Common Kingfisher'])
    expect(search('aLcEdO atthis')).toEqual(['Common Kingfisher'])
    expect(search('Grey PEACOCK pheasant')).toEqual(['Gray Peacock-Pheasant'])
    expect(search('Blue Whistling Thrush')).toEqual([])
    expect(search('White-crowned Forktail')).toEqual([])
    expect(search('Striated Heron')).toEqual([])
  })

  test('finds historical binomials only for unchanged species concepts', () => {
    const renamed = master.taxonomyHistory.filter(old => old.relationship === 'SAME_CONCEPT'
      && birds.find(bird => bird.id === old.id)?.scientificName !== old.scientificName)
    expect(renamed).toHaveLength(6)
    for (const old of renamed) {
      const matches = findBirds(birds, { ...initialFilters, query: old.scientificName.toUpperCase() })
      expect(matches.map(bird => bird.id)).toEqual([old.id])
    }
    expect(search('Enicurus leschenaulti')).toEqual([])
    expect(search('Myophonus caeruleus')).toEqual(['Chinese Whistling-Thrush'])
  })

  test('does not choose between competing legacy aliases', () => {
    const species = master.species.slice(0, 2).map(bird => ({
      ...bird, legacyReferences: [{ sourceId: 'owner-v6', englishName: 'Fixture alias' }],
    }))
    expect(search('fixture alias', projectBirds({ ...master, species }))).toEqual([])
  })

  test('only includes verified Khmer names and sourced IUCN status', () => {
    const names = [
      { speciesId: ids[0], name: 'បក្សីសាកល្បង', languageCode: 'km', reviewStatus: 'VERIFIED' },
      { speciesId: ids[1], name: 'បក្សីសាកល្បង', languageCode: 'km', reviewStatus: 'PENDING_REVIEW' },
    ]
    const conservation = ids.slice(0, 3).map((speciesId, i) => ({
      scientificName: master.species[i].scientificName, avibaseId: master.species[i].externalReferences.avibaseId,
      assessmentDate: '2025-01-01', speciesId, authority: 'IUCN', category: 'LC', sourceId: i === 2 ? '' : 'fixture',
      reviewStatus: i === 1 ? 'PENDING_REVIEW' : 'VERIFIED',
    }))
    const projected = projectBirds({ ...master, names, conservation })
    expect(search('សាកល្បង', projected)).toEqual([birds[0].englishName])
    expect(projected.filter(bird => bird.iucn).map(bird => bird.id)).toEqual([ids[0]])
  })

  test('combines photo, family and occurrence filters and sorts without mutating rows', () => {
    const sample = [{ ...birds[0], thumbnail: 'example.webp' }, ...birds.slice(1)]
    expect(findBirds(sample, { ...initialFilters, family: master.families.find(f => f.scientificName === 'Anatidae')!.id, photos: 'with',
      occurrence: 'RECORDED' })).toEqual([sample[0]])
    expect(findBirds(sample, { ...initialFilters, photos: 'without' })).toHaveLength(710)
    const sorted = findBirds(sample, { ...initialFilters, sort: 'alphabetical' })
    expect(sorted[0].englishName).toMatch(/^A/)
    expect(findBirds(sorted, initialFilters)[0].sequence).toBe(Math.min(...birds.map(b => b.sequence)))
    expect(sample.map(b => b.id)).toEqual(ids)
  })

  test('rejects duplicate identities and external thumbnail URLs', () => {
    expect(() => readBirds([birds[0], birds[0]])).toThrow()
    expect(() => readBirds([{ ...birds[0], thumbnail: 'https://example.org/a.webp' }])).toThrow()
  })

  test('pending gallery photos are local only, public photos require approval and credits', () => {
    const photo = { speciesId: ids[0], primary: true, type: 'PHOTOGRAPH', reviewStatus: 'PENDING_REVIEW',
      rights: { photographer: 'Fixture', copyright: 'Fixture', license: 'Test' },
      variants: { thumbnail: { bytes: 1, path: 'fixture', sha256: 'fixture' } } }
    expect(allowedPhoto(photo, true)).toBe(true)
    expect(allowedPhoto(photo, false)).toBe(false)
    expect(allowedPhoto({ ...photo, primary: false }, true)).toBe(true)
    expect(allowedPhoto({ ...photo, primary: false }, false)).toBe(false)
    expect(allowedPhoto({ ...photo, reviewStatus: 'REJECTED' }, true)).toBe(false)
    const approved = { ...photo, reviewStatus: 'APPROVED' }
    expect(allowedPhoto(approved, false)).toBe(true)
    expect(allowedPhoto({ ...approved, primary: false }, false)).toBe(true)
    expect(allowedPhoto({ ...approved, rights: { ...photo.rights, license: null } }, false)).toBe(false)
  })
})
