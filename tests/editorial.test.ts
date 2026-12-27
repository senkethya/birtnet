import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import Ajv from 'ajv'
import { expect, test } from 'vitest'
import { loadPreview } from '../scripts/data/editorial'
import { projectBirds } from '../scripts/data/directory'
import master from '../data/master/birds.json'
import { missing, sections } from '../src/modules/bird/editorial'

const data = loadPreview()
const root = 'data/species-knowledge/'
const base = root + 'V1.0.0-alpha.1/'
const current = root + data.version + '/'
const read = (file:string) => JSON.parse(readFileSync(file,'utf8'))
const alpha = read(current+'species.json')

test('alpha.2 validates and all alpha.1 artifacts remain pinned', () => {
  const validate = new Ajv().compile(read(current+'schema.json'))
  expect(validate(alpha),JSON.stringify(validate.errors)).toBe(true)
  for (const [file,hash] of Object.entries(read(base+'manifest.json').sha256)) {
    expect(createHash('sha256').update(readFileSync(base+file)).digest('hex')).toBe(hash)
  }
})

test('joins all 711 catalogue records, retaining names, occurrence, research and review boundaries', () => {
  const old = read(base+'species.json')
  const birds = new Map(projectBirds(master).map(b => [b.id,b]))
  expect(alpha.taxonomy).toEqual(old.taxonomy)
  expect(Object.keys(data.accounts).sort()).toEqual([...birds.keys()].sort())
  const counts: Record<string,number> = {}
  for (const [i,row] of alpha.species.entries()) {
    const bird = birds.get(row.id)!
    expect([row.id,row.ai,row.appearance]).toEqual([old.species[i].id,old.species[i].ai,old.species[i].appearance])
    expect([row.englishName,row.scientificName,row.genusId,row.occurrenceStatus])
      .toEqual([bird.englishName,bird.scientificName,bird.genusId,bird.occurrence])
    expect(row.khmerNames?.find((n:{preferred:boolean})=>n.preferred)?.name).toBe(bird.khmerName)
    expect(row.review.publicationApproved).toBe(false)
    const {human:h,sources} = data.accounts[row.id]
    counts[h.fullSpeciesAccountStatus] = (counts[h.fullSpeciesAccountStatus] ?? 0)+1
    for (const ref of sources) expect(ref.url).toMatch(/^https?:\/\//)
    for (const other of [...h.similarSpecies ?? [], ...h.comparisonCandidates]) expect(birds.has(other.speciesId)).toBe(true)
    expect(sections(h)[0].text).toBe(h.description)
  }
  expect(counts).toEqual(read(current+'manifest.json').accountStatuses)
  expect(Object.values(data.accounts).filter(a=>missing(a,'voice'))).toHaveLength(704)
  expect(JSON.stringify(data)).not.toContain('frozenVector')
})
