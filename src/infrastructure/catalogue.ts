import type { Bird, BirdRepository } from '../modules/bird/catalogue'

function text(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function validBird(value: unknown): value is Bird {
  if (!value || typeof value !== 'object') return false
  const bird = value as Partial<Bird>
  return text(bird.id) && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(bird.id)
    && text(bird.englishName) && text(bird.scientificName) && text(bird.family)
    && Number.isSafeInteger(bird.sequence) && Array.isArray(bird.aliases) && bird.aliases.every(text)
    && (bird.occurrence === 'RECORDED' || bird.occurrence === 'POTENTIAL')
    && (bird.khmerName === undefined || text(bird.khmerName))
    && (bird.khmerAlternatives === undefined ||
      (Array.isArray(bird.khmerAlternatives) && bird.khmerAlternatives.every(text)))
    && (bird.credit === undefined || text(bird.credit))
    && (bird.iucn === undefined || (text(bird.iucn) && /^(EX|EW|CR|EN|VU|NT|LC|DD|NE)$/.test(bird.iucn)))
    && (bird.thumbnail === undefined || (text(bird.thumbnail) && /^[a-f0-9]{64}\.webp$/.test(bird.thumbnail)))
}

export function readBirds(data: unknown): Bird[] {
  if (!Array.isArray(data) || !data.length || !data.every(validBird)
    || new Set(data.map(bird => bird.id)).size !== data.length) {
    throw new Error('Invalid directory catalogue')
  }
  return data
}

async function fetchBirds() {
  const response = await fetch(import.meta.env.BASE_URL + 'directory/birds.json', {
    mode: 'same-origin', redirect: 'error',
  })
  if (!response.ok) throw new Error('Directory unavailable')
  return readBirds(await response.json())
}

let pending: Promise<Bird[]> | undefined

export const catalogue: BirdRepository = {
  load() {
    pending ??= fetchBirds().catch(error => {
      pending = undefined
      throw error
    })
    return pending
  },
}
