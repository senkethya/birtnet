import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import region from '../data/occurrence/cambodia.json'
import release from '../data/master/manifest.json'
import { candidateCount, isEligible, validateRegion } from '../src/modules/identification/eligibility'
import { dimensions, IdentificationService, rank, type Species } from '../src/modules/identification/service'

const catalogue: Species[] = JSON.parse(readFileSync('data/master/birds.json', 'utf8')).species

function bird(name: string) {
  const found = catalogue.find(row => row.englishName === name)
  if (!found) throw new Error(name)
  return found
}

const recorded = bird('Pied Avocet')
const unsupported = bird('Common Cuckoo')
const pending = bird('Gray-headed Swamphen')
const optional = bird('Japanese Quail')
const listed = bird('Amur Falcon')
const image = new Float32Array(dimensions)
image[0] = 1

test('the KH release covers the exact catalogue once and rejects drift', () => {
  validateRegion(release.masterSha256, catalogue)
  expect(() => validateRegion('wrong', catalogue)).toThrow()
  expect(() => validateRegion(release.masterSha256, catalogue.slice(1))).toThrow()
  const duplicate = [...catalogue]
  duplicate[0] = duplicate[1]
  expect(() => validateRegion(release.masterSha256, duplicate)).toThrow()
  expect(candidateCount()).toBe(623)
  expect(candidateCount(true)).toBe(675)
  expect(catalogue.filter(b => isEligible(b))).toHaveLength(623)
  expect(catalogue.filter(b => isEligible(b, true))).toHaveLength(675)
  for (const name of ['Pied Avocet', 'Northern Forktail', 'Chinese Whistling-Thrush',
    'Yellow-billed Whistling-Thrush', 'Cambodian Flowerpecker']) {
    expect(isEligible(bird(name))).toBe(true)
  }
})

test('all eight eBird-listed potentials stay labelled potential and require opt-in', () => {
  const overlap = catalogue.filter(b => region.potentialListed.includes(b.id))
  expect(overlap).toHaveLength(8)
  for (const b of overlap) {
    expect(b.occurrenceStatus).toBe('POTENTIAL')
    expect(isEligible(b)).toBe(false)
    expect(isEligible(b, true)).toBe(true)
  }
})

test('excluded rows cannot fill the top five even with perfect similarity', async () => {
  const blocked = catalogue.filter(b => region.unsupported.includes(b.id) || region.unresolved.includes(b.id))
  expect(blocked).toHaveLength(36)
  const allowed = catalogue.filter(b => isEligible(b)).slice(0, 5)
  const species = [...blocked, optional, listed, ...allowed]
  const vectors = new Float32Array(species.length * dimensions)
  // Synthetic unit vectors. The first 38 rows outrank every default candidate.
  for (const [i, b] of species.entries()) {
    vectors[i * dimensions + (allowed.includes(b) ? 1 : 0)] = 1
  }
  const service = new IdentificationService({ async encode() { return image } }, { species, vectors })
  const standard = await service.identify(image)
  expect(standard.matches.map(m => m.id)).toEqual(allowed.map(b => b.id))
  const expanded = await service.identify(image, true)
  expect(expanded.matches.map(m => m.id)).toEqual(
    [optional, listed, ...allowed.slice(0, 3)].map(b => b.id))
  expect(expanded.matches.slice(0, 2).every(m => m.occurrenceStatus === 'POTENTIAL')).toBe(true)
  expect((await service.identify(image)).matches).toEqual(standard.matches)
})

test('skip blocked vector reads and retain the original matrix offsets', () => {
  const species = [unsupported, pending, optional, recorded]
  const data = new Float32Array(species.length * dimensions)
  data[3 * dimensions] = -1
  const vectors = new Proxy(data, {
    get(target, key) {
      if (typeof key === 'string' && Number(key) < 3 * dimensions) throw new Error('Excluded row read')
      return Reflect.get(target, key)
    },
  })
  expect(rank(image, { species, vectors })).toEqual([{ ...recorded, score: -1 }])
})

test('unknown, mismatched, unresolved and unsupported rows fail closed even in potential mode', () => {
  const species: Species[] = [unsupported, pending, bird('Clamorous Reed Warbler'),
    { ...recorded, id: 'unknown' }, { ...recorded, taxonomyStatus: 'PENDING_REVIEW' },
    { ...recorded, occurrenceStatus: 'POTENTIAL' }, { ...listed, occurrenceStatus: 'RECORDED' }]
  const vectors = new Float32Array(species.length * dimensions)
  expect(rank(image, { species, vectors }, true)).toEqual([])
})
