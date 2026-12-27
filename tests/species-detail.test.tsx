import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import master from '../data/master/birds.json'
import release from '../data/master/manifest.json'
import knowledge from '../data/master/knowledge.json'
import { projectBirds, withKnowledge } from '../scripts/data/directory'
import { PhotoGallery } from '../src/app/PhotoGallery'
import { SpeciesDetail } from '../src/app/SpeciesDetail'
import { labels } from '../src/app/labels'
import { readBirds } from '../src/infrastructure/catalogue'
import type { Bird } from '../src/modules/bird/catalogue'

const birds = readBirds(projectBirds(master))
const sample = birds.find(bird => bird.englishName === 'Cotton Pygmy-Goose')!
const photo = {
  id: '14291668-9e89-44da-adc2-10ea66d5dbfb',
  thumbnail: 'a'.repeat(64) + '.webp', preview: 'b'.repeat(64) + '.webp', large: 'c'.repeat(64) + '.webp',
  rights: { photographer: 'Test photographer', copyright: 'Test copyright', license: 'Test licence' },
}
const illustrated = { ...sample, gallery: [photo, { ...photo, id: sample.id }], thumbnail: photo.thumbnail }

function detail(bird?: Bird, language: 'en' | 'km' = 'en') {
  return renderToStaticMarkup(<SpeciesDetail bird={bird} t={labels[language]} language={language} />)
}

test('retains historical spellings and taxonomic order names', () => {
  expect(birds.every(b => b.order && b.family)).toBe(true)
  expect(sample.order).toBe('Anseriformes')
  expect(sample.family).toBe('Anatidae')
  expect(detail(birds.find(b => b.englishName === 'Rock Pigeon'))).toContain('Rock Dove')
  expect(detail(birds.find(b => b.englishName === 'Chestnut Bunting'))).toContain('<em lang="la">Emberiza rutila</em>')
  expect(detail(birds.find(b => b.englishName === 'Northern Forktail'))).not.toContain('White-crowned Forktail')
})

test('both interfaces show all names, alternatives and only supplied conservation data', () => {
  for (const language of ['en', 'km'] as const) {
    const html = detail(sample, language)
    for (const name of [sample.englishName, sample.scientificName, sample.khmerName!, ...sample.khmerAlternatives!]) {
      expect(html).toContain(name)
    }
    expect(html).toContain(labels[language].recorded)
    expect(html).not.toContain('IUCN')
    expect(detail({ ...sample, iucn: 'LC', occurrence: 'POTENTIAL' }, language)).toContain('IUCN LC')
    expect(detail({ ...sample, occurrence: 'POTENTIAL' }, language)).toContain(labels[language].potential)
  }
})

test('only reviewed overviews are displayed, indicating English fallback', () => {
  const entry = { speciesId: sample.id, languageCode: 'en', overview: 'Sample text', reviewStatus: 'APPROVED' }
  const rows = projectBirds({ ...master, descriptions: [entry,
    { ...entry, languageCode: 'km', overview: 'Draft', reviewStatus: 'DRAFT' }] })
  const bird = rows.find(b => b.id === sample.id)!
  expect(bird.overview).toEqual({ en: 'Sample text' })
  expect(detail(bird, 'km')).toContain('English')
  expect(detail(bird, 'km')).toContain('Sample text')
  expect(detail({ ...bird, overview: { ...bird.overview, km: 'សាកល្បង' } }, 'km')).toContain('សាកល្បង')
})

test('handles invalid routes, absent Khmer, photos and descriptions', () => {
  expect(detail()).toContain(labels.en.missingBird)
  expect(detail()).toContain('href="#directory"')
  expect(detail(birds.find(b => b.englishName === 'Pied Avocet'))).toContain('ជើងទៀនចំពុះង')
  const html = detail(birds.find(b => !b.khmerName && !b.khmerAlternatives?.length))
  expect(html).toContain(labels.en.noPhoto)
  expect(html).toContain(labels.en.noOverview)
  expect(html).not.toContain('lang="km"')
  expect(html).not.toContain('<img')
})

test('initial gallery uses a preview and lazy thumbnails with attribution, deferring large images', () => {
  const html = detail(readBirds([illustrated])[0])
  expect(html).toContain(photo.preview)
  expect(html).toContain(photo.thumbnail)
  expect(html.match(/loading="lazy"/g)).toHaveLength(2)
  expect(html).not.toContain(photo.large)
  for (const field of Object.values(photo.rights)) expect(html).toContain(field)
})

test('rejects duplicate media, primary mismatch and non-local variant paths', () => {
  expect(() => readBirds([{ ...illustrated, gallery: [photo, photo] }])).toThrow()
  expect(() => readBirds([{ ...illustrated, thumbnail: photo.preview }])).toThrow()
  for (const key of ['thumbnail', 'preview', 'large']) {
    expect(() => readBirds([{ ...illustrated, gallery: [{ ...photo, [key]: '../private/image.webp' }] }])).toThrow()
  }
})

test('knowledge is bound to the release and changes require a new checksum', () => {
  expect(projectBirds(withKnowledge(master, release, knowledge))).toHaveLength(711)
  expect(() => withKnowledge(master, { ...release, masterSha256: 'different' }, knowledge)).toThrow()
  expect(() => withKnowledge(master, release, { ...knowledge, sources: [{ id: 'unbound' }] })).toThrow()
})

test('detail uses latest verified assessment independently of translations and gallery rights', () => {
  const species = master.species.find(row => row.id === sample.id)!
  const record = {
    speciesId: species.id, scientificName: species.scientificName, avibaseId: species.externalReferences.avibaseId,
    authority: 'IUCN', category: 'LC', assessmentDate: '2023-01-01', sourceId: 'fixture', reviewStatus: 'VERIFIED',
  }
  const conservation = [
    { ...record, assessmentDate: '2024-01-01', category: 'NT' }, record,
    { ...record, assessmentDate: '2025-01-01', category: 'EN', reviewStatus: 'PENDING_REVIEW' },
  ]
  const entry = { speciesId: sample.id, languageCode: 'en', overview: 'Synthetic sample', reviewStatus: 'VERIFIED' }
  const descriptions = [entry, { ...entry, languageCode: 'km', overview: 'សាកល្បង' }]
  const rows = projectBirds({ ...master, descriptions, conservation })
  const bird = { ...rows.find(row => row.id === sample.id)!, gallery: illustrated.gallery }
  for (const language of ['en', 'km'] as const) {
    const html = detail(bird, language)
    expect(html).toContain(language === 'km' ? 'សាកល្បង' : 'Synthetic sample')
    expect(html).toContain('IUCN NT')
    expect(html).not.toContain('IUCN EN')
    for (const credit of Object.values(photo.rights)) expect(html).toContain(credit)
  }
})

test('comparison uses the credited primary preview and localized controls without loading other variants', () => {
  for (const t of [labels.en, labels.km]) {
    const html = renderToStaticMarkup(<PhotoGallery bird={illustrated} t={t} comparison />)
    expect(html).toContain(photo.preview)
    expect(html).not.toContain(photo.large)
    expect(html).not.toContain(photo.thumbnail)
    expect(html).toContain('1/2')
    expect(html).toContain(t.previous)
    expect(html).toContain(t.next)
    for (const field of Object.values(photo.rights)) expect(html).toContain(field)
    const empty = renderToStaticMarkup(<PhotoGallery bird={sample} t={t} comparison />)
    expect(empty).toContain(t.noPhoto)
    expect(empty).not.toContain('<img')
    expect(empty).not.toContain(t.next)
  }
})
