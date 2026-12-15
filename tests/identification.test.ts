import { expect, test } from 'vitest'
import region from '../data/occurrence/cambodia.json'
import { joinRows } from '../src/infrastructure/assets'
import { IdentificationService, rank, type Species } from '../src/modules/identification/service'
import { cropStart, preprocess } from '../src/modules/identification/preprocess'

function synthetic(id: string): Species {
  return { id, englishName: id, scientificName: id, occurrenceStatus: 'RECORDED', taxonomyStatus: 'MATCHED' }
}

const species = region.verifiedRecorded.slice(0, 6).map(synthetic)
const image = new Float32Array(768)
image[0] = 1

test('stable cosine ranking includes negative scores and limits results to five', async () => {
  const vectors = new Float32Array(768 * species.length)
  for (const [i, score] of [-1, 0, 0.6, 1, 0, -0.6].entries()) {
    vectors[i * 768] = score
    vectors[i * 768 + 1] = Math.sqrt(1 - score ** 2)
  }
  const service = new IdentificationService({ async encode() { return image } }, { species, vectors })
  const { matches } = await service.identify(new Float32Array(0))
  expect(matches.map(match => match.id)).toEqual([3, 2, 1, 4, 5].map(i => species[i].id))
  expect(matches[4].score).toBeCloseTo(-0.6)
  expect(() => rank(image, { species: [], vectors })).toThrow()
  for (const value of [0, Infinity, NaN]) {
    const bad = image.slice()
    bad[0] = value
    expect(() => rank(bad, { species, vectors })).toThrow()
  }
})

test('join on species identity, rejecting duplicate, missing and mismatched entries', () => {
  const birds = ['a', 'b'].map(synthetic)
  const rows = [{ row: 0, speciesId: 'b', scientificName: 'b' },
    { row: 1, speciesId: 'a', scientificName: 'a' }]
  expect(joinRows(birds, rows)).toEqual([birds[1], birds[0]])
  for (const changes of [{ row: 2 }, { speciesId: 'x' }, { scientificName: 'x' },
    { speciesId: 'b', scientificName: 'b' }]) {
    expect(() => joinRows(birds, [rows[0], { ...rows[1], ...changes }])).toThrow()
  }
  expect(() => joinRows(birds, rows.slice(1))).toThrow()
})

test('round crop to even and preserve RGB planes and normalization after resizing', () => {
  expect([224, 225, 226, 227, 229].map(cropStart)).toEqual([0, 0, 1, 2, 2])
  const data = new Uint8ClampedArray(448 * 672 * 4)
  for (let i = 0; i < data.length; i += 4) data.set([255, 0, 128, 255], i)
  const pixels = preprocess({ width: 448, height: 672, data } as ImageData)
  const plane = 224 * 224
  expect(pixels.length).toBe(3 * plane)
  expect(pixels[0]).toBeCloseTo((1 - 0.48145466) / 0.26862954)
  expect(pixels[plane]).toBeCloseTo(-0.4578275 / 0.26130258)
  expect(pixels.at(-1)).toBeCloseTo((128 / 255 - 0.40821073) / 0.27577711)
})
