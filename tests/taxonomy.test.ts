import { expect, test } from 'vitest'
import master from '../data/master/birds.json'
import { projectBirds } from '../scripts/data/directory'
import { readBirds } from '../src/infrastructure/catalogue'
import { initialFilters, findBirds } from '../src/modules/bird/catalogue'
import { common, directoryLink, groupName, matchesGroup, readFilters, relatives, taxonomy } from '../src/modules/bird/taxonomy'

const birds = readBirds(projectBirds(master))
const tree = taxonomy(birds)
const king = birds.find(row => row.englishName === 'Blue-eared Kingfisher')!
const { genus, family } = relatives(king,tree)

test('all catalogue identities, parents and occurrences come from the unchanged master', () => {
  expect([birds.length,tree.family.size,tree.genus.size]).toEqual([711,93,352])
  for (const row of master.species) {
    const parent = master.genera.find(g => g.id === row.genusId)!
    const f = master.families.find(f => f.id === parent.familyId)!
    expect(birds.find(b => b.id === row.id)).toMatchObject({ genus:parent.scientificName, genusId:parent.id,
      family:f.scientificName, familyId:f.id, scientificName:row.scientificName, occurrence:row.occurrenceStatus })
  }
  for (const group of tree.family.values()) {
    expect(common(group,'en')).not.toBe(group.scientific)
    expect(group.recorded + group.potential).toBe(group.members.length)
  }
})

test('Kingfishers, taxonomy search, localized fallback and individual UUID filters', () => {
  expect([family.members.length,family.recorded,family.potential,genus.members.length]).toEqual([12,11,1,3])
  expect(groupName(genus,'km')).toBe('Alcedo (Kingfishers)')
  for (const name of ['kINgFiSher','Alcedinidae']) expect(matchesGroup(family,name)).toBe(true)
  const filters = {...initialFilters,family:family.id}
  expect(findBirds(birds,filters)).toHaveLength(12)
  expect(findBirds(birds,{...initialFilters,genus:genus.id})).toHaveLength(3)
  expect(findBirds(birds,{...filters,genus:genus.id,occurrence:'POTENTIAL'}).map(b=>b.englishName)).toEqual(["Blyth's Kingfisher"])
  expect(findBirds(birds,{...filters,family:'Alcedinidae'})).toEqual([])
})

test('filter URL roundtrip, incompatible genus and clean taxonomy links', () => {
  const filters = {family:family.id,genus:genus.id,query:'ចចាត + & ?',sort:'alphabetical',photos:'with',occurrence:'RECORDED'}
  expect(readFilters(directoryLink(filters).split('?')[1],tree)).toEqual(filters)
  expect(readFilters('family='+family.id+'&genus='+birds[0].genusId,tree).genus).toBe('')
  expect(directoryLink({genus:genus.id})).toBe('#directory?genus='+genus.id)
})

test('all relatives are unique, limited only outside the genus and exclude the subject', () => {
  for (const bird of birds) {
    const { sameGenus, otherFamilyMembers, genus, family } = relatives(bird,tree)
    const all = [...sameGenus,...otherFamilyMembers]
    expect(sameGenus.length).toBe(genus.members.length-1)
    expect(otherFamilyMembers.length).toBe(Math.min(6,family.members.length-genus.members.length))
    expect(new Set(all.map(b=>b.id)).size).toBe(all.length)
    expect(all.every(b=>b.id!==bird.id && b.familyId===bird.familyId)).toBe(true)
  }
  expect([...tree.family.values()].find(f=>f.scientific==='Muscicapidae')?.members).toHaveLength(56)
  expect(relatives(birds.find(b=>b.englishName==='Banded Kingfisher')!,tree).sameGenus).toEqual([])
})
