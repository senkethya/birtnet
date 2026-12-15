import region from '../../../data/occurrence/cambodia.json'
import type { Species } from './service'

const recorded = new Set(region.verifiedRecorded)
const potential = new Set([...region.potentialOnly, ...region.potentialListed])

export function validateRegion(masterSha256: string, catalogue: Species[]) {
  const all = [...region.verifiedRecorded, ...region.potentialOnly, ...region.potentialListed,
    ...region.unsupported, ...region.unresolved]
  const ids = new Set(all)
  if (region.region !== 'KH' || region.masterSha256 !== masterSha256 ||
      all.length !== catalogue.length || ids.size !== all.length) {
    throw new Error('Incompatible Cambodian occurrence data')
  }
  for (const bird of catalogue) {
    if (!ids.delete(bird.id) ||
        (recorded.has(bird.id) && bird.occurrenceStatus !== 'RECORDED') ||
        (potential.has(bird.id) && bird.occurrenceStatus !== 'POTENTIAL') ||
        ((recorded.has(bird.id) || potential.has(bird.id)) && bird.taxonomyStatus !== 'MATCHED')) {
      throw new Error('Invalid Cambodian occurrence mapping')
    }
  }
}

export function isEligible(bird: Species, includePotential = false) {
  if (bird.taxonomyStatus !== 'MATCHED') return false
  if (bird.occurrenceStatus === 'RECORDED') return recorded.has(bird.id)
  return includePotential === true && bird.occurrenceStatus === 'POTENTIAL' && potential.has(bird.id)
}

export function candidateCount(includePotential = false) {
  return recorded.size + (includePotential ? potential.size : 0)
}
