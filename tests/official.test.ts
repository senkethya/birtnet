import { expect, test } from 'vitest'
import { classify, officialData } from '../src/modules/identification/official'
import { officialPreprocess } from '../src/modules/identification/preprocess'
import { dimensions, type Species } from '../src/modules/identification/service'
import region from '../data/occurrence/cambodia.json'

const species = [...region.verifiedRecorded.slice(0, 3), region.potentialOnly[0], region.unsupported[0]]
  .map((id, i): Species => ({
    id, scientificName: 'species ' + i, englishName: 'name ' + i, taxonomyStatus: 'MATCHED',
    occurrenceStatus: i === 3 ? 'POTENTIAL' : 'RECORDED',
  }))
const matrix = new Float32Array(species.length * dimensions)
const rows = species.map(({ id, scientificName }, i) => {
  matrix[i * dimensions + i] = 1
  return { id, scientificName, index: i, lineage: ['Animalia', 'Chordata', 'Aves', 'Order', i < 2 ? 'F' : 'Other', 'G', String(i)] }
})
const manifest = { scale: 2, model: 'revision', tree: '5f2dc493b3dc0e544438a04038ab15faa646b749', rows }
const official = officialData(manifest, matrix.buffer, [...species].reverse(), 'revision')

test('filtered softmax uses published vector order and learned scale, retaining raw similarity', () => {
  const image = new Float32Array(dimensions)
  image.set([0.4, 0.4, 0.6, Math.sqrt(0.32)])
  const result = classify(image, official)
  expect(result.species.map(b => b.id)).toEqual([species[2].id, species[0].id, species[1].id])
  expect(result.species[0].score).toBeCloseTo(0.6)
  expect(result.species[0].probability).toBeCloseTo(1 / (1 + 2 * Math.exp(-0.4)))
  expect(result.family[0].name).toBe('Animalia Chordata Aves Order F')
  expect(result.genus).toHaveLength(2)
  expect(result.order[0].score).toBeCloseTo(1)
  expect(classify(image, official, true).species).toHaveLength(4)
})

test('small species probabilities remain in softmax but are excluded from group sums', () => {
  const result = classify(matrix.slice(0, dimensions), { ...official, scale: 100 })
  expect(result.species[1].probability).toBeGreaterThan(0)
  expect(result.family).toHaveLength(1)
})

test('rejects invalid revision, row identity, order and vector integrity', () => {
  const load = (m: typeof manifest) => officialData(m, matrix.buffer, species, 'revision')
  expect(() => load({ ...manifest, model: 'old' })).toThrow()
  expect(() => load({ ...manifest, rows: [...rows].reverse() })).toThrow()
  expect(() => load({ ...manifest, rows: rows.map(row => ({ ...row, scientificName: 'wrong' })) })).toThrow()
  expect(() => officialData(manifest, new ArrayBuffer(matrix.byteLength), species, 'revision')).toThrow()
})

test('official RGB transform retains both edges of a non-square image without a center crop', () => {
  const data = new Uint8ClampedArray(224 * 448 * 4)
  for (let i = 0; i < data.length; i += 4) data[i] = i / 4 % 448 < 64 ? 255 : 0
  const pixels = officialPreprocess({ data, width: 448, height: 224 } as ImageData)
  expect(pixels[0]).toBeCloseTo((1 - 0.48145466) / 0.26862954)
  expect(pixels[31]).toBeCloseTo((0.875 - 0.48145466) / 0.26862954)
  expect(pixels[223]).toBeCloseTo(-0.48145466 / 0.26862954)
  expect(pixels[224 * 224]).toBeCloseTo(-0.4578275 / 0.26130258)
})
