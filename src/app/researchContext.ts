import type { Bird } from '../modules/bird/catalogue'
import type { Crop } from '../modules/identification/crop'
import type { State } from './runtime'
import { revision } from '../infrastructure/release'

export type ResearchInput = { file?: File, crop?: Crop, result?: State['result'], language: 'en' | 'km' }
export function identity(bird?: Bird) {
  if (!bird) return null
  const { id, scientificName, englishName, khmerName, family } = bird
  return { id, scientificName, englishName, khmerName, family, genus: scientificName.split(' ')[0] }
}

export function researchContext(input: ResearchInput, expected?: Bird) {
  const { file, crop, result } = input
  const metadata = {
    photo: file ? { name: file.name, bytes: file.size, modified: file.lastModified } : null,
    crop: crop ?? null, expectedSpecies: identity(expected), modelVersion: 'imageomics/bioclip-2', revision,
  }
  return { ...input, image: result?.image, expected, metadata }
}
export type Context = ReturnType<typeof researchContext>
