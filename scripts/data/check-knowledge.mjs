/* global console */
// Standalone BR-11.1 audit. Imports only the pure prompt builder, never the encoder.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import Ajv from 'ajv'
import { createServer } from 'vite'

const root = 'data/species-knowledge/V1.0.0-alpha.1/'
const read = file => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
const digest = path => createHash('sha256').update(readFileSync(path)).digest('hex')
const data = read(root + 'species.json')
const manifest = read(root + 'manifest.json')
const sources = read(root + 'source-inventory.json')
for (const [file, sum] of Object.entries(manifest.sha256)) assert.equal(digest(root + file), sum, file)
for (const [key, source] of Object.entries(sources)) {
  assert.equal(source.sha256, manifest.sourceDatasets[key])
  if (key !== 'owner') assert.equal(digest(source.file), source.sha256, key)
}
const ajv = new Ajv({ allErrors: true })
const validate = ajv.compile(read(root + 'schema.json'))
assert.ok(validate(data), ajv.errorsText(validate.errors))
const master = read(sources.master.file)
const drafts = new Map(read(sources.draft.file).species.map(r => [r.speciesId, r]))
const ids = new Set(data.species.map(r => r.id))
assert.equal(ids.size, 711)
assert.equal(data.version, manifest.version)
assert.equal(data.species.length, manifest.speciesCount)
assert.deepEqual(data.species.map(r => r.id), master.species.map(r => r.id))
const names = read(sources.groups.file).names
for (const key of ['orders', 'families', 'genera']) {
  assert.deepEqual(data.taxonomy[key], master[key].map(row =>
    key === 'orders' ? row : { ...row, commonNames: names[row.id] ?? null }))
}
const foundation = new Set(data.references['C-V09.1'].map(r => r.id))
const registry = new Map(read(sources.registry.file).profiles.map(p => [p.id, p]))
let frozen = 0
const server = await createServer({
  configFile: false, server: { middlewareMode: true, watch: null, hmr: false },
  appType: 'custom', optimizeDeps: { noDiscovery: true }
})
try {
  const { promptsFor } = await server.ssrLoadModule('/src/modules/identification/finalSelection.ts')
  for (const [i, record] of data.species.entries()) {
    const { id, ai, human } = record
    const draft = drafts.get(id)
    const bird = master.species[i]
    for (const key of ['englishName', 'scientificName', 'genusId', 'occurrenceStatus', 'taxonomyStatus']) {
      assert.equal(record[key], bird[key], id)
    }
    assert.equal(record.ebirdCode, bird.externalReferences.ebirdCode)
    assert.deepEqual((record.khmerNames ?? []).map(n => ({ speciesId: id, ...n })),
      master.names.filter(n => n.speciesId === id))
    for (const key of ['description', 'identificationTips', 'comparisonCandidates']) {
      assert.deepEqual(human[key], draft[key])
    }
    for (const ref of human.foundationRefs ?? []) assert.ok(foundation.has(ref), ref)
    for (const ref of human.sourceRefs) assert.ok(Object.hasOwn(data.references.draft, ref), ref)
    for (const other of [...(human.similarSpecies ?? []), ...human.comparisonCandidates]) {
      assert.ok(ids.has(other.speciesId) && id !== other.speciesId)
    }
    for (const path of human.seasonalPlumage ?? []) {
      assert.ok(path.split('/').slice(1).reduce((row, key) => row[key], record))
    }
    assert.deepEqual(ai.diagnosticProfile, draft.diagnosticProfile)
    const prompts = promptsFor(ai.prompts.nativeReconstruction, ai.diagnosticProfile)
    assert.equal(prompts.length, 9)
    assert.ok(prompts.every(t => t && t.length <= 2048))
    if (registry.has(id)) {
      assert.equal(ai.prompts.registration.version, registry.get(id).version)
      for (const [j, prompt] of prompts.entries()) {
        const pos = 'P' + (j + 1)
        const saved = draft.existingP1ToP9.prompts[pos]
        assert.equal(ai.prompts.overrides[pos].text, saved.text)
        assert.equal(prompt, saved.text)
        frozen++
      }
    } else {
      assert.equal(ai.prompts.registration, null)
      assert.equal(ai.prompts.overrides, null)
    }
  }
} finally {
  await server.close()
}
assert.equal(frozen, 144)
console.log('Verified schema, source pins, taxonomy, names, references and 711 prompt definitions.')
console.log(frozen, 'registered positions match the original prompts.')
