import { officialData, type OfficialData } from '../modules/identification/official'
import { validateRegion } from '../modules/identification/eligibility'
import { checkUnit, dimensions, type Species, type Embeddings } from '../modules/identification/service'
import { khmerNames } from '../modules/bird/names'

import { active, cacheName, hashes, revision, legacyHashes, sha256, source, type Name } from './release'

type Read = ReturnType<typeof source>

async function checked(name: Name, read: Read, pins = hashes): Promise<ArrayBuffer> {
  const response = await read(name)
  const data = name.endsWith('.json')
    ? new TextEncoder().encode(JSON.stringify(await response.json())).buffer
    : await response.arrayBuffer()
  if (await sha256(data) !== pins[name]) throw new Error('Checksum mismatch for ' + name)
  return data
}

export async function installedAssets() {
  const cache = await caches.open(cacheName)
  const release = await active(cache)
  if (!release) throw new Error('Missing installation')
  const read = source(cache, release)
  const data = await repository(read, release.protocol).load()
  return { data, bytes: new Uint8Array(await checked('encoder.onnx', read)) }
}

interface Row {
  row: number
  speciesId: string
  scientificName: string
}

export function joinRows(catalogue: Species[], rows: Row[]) {
  const byId = new Map(catalogue.map(bird => [bird.id, bird]))
  if (byId.size !== catalogue.length || rows.length !== catalogue.length) {
    throw new Error('Invalid catalogue size')
  }
  return rows.map(function resolve(row, index) {
    const bird = byId.get(row.speciesId)
    if (!bird || row.row !== index || row.scientificName !== bird.scientificName) {
      throw new Error('Invalid species mapping')
    }
    byId.delete(row.speciesId)
    const { id, englishName, scientificName, occurrenceStatus, taxonomyStatus } = bird
    return { id, englishName, scientificName, occurrenceStatus, taxonomyStatus }
  })
}

export function repository(read: Read, protocol: number): { load(): Promise<Embeddings & { official?: OfficialData }> } {
  return { async load() {
    const [birds, dataset, embeddings, binary] = await Promise.all([
      checked('birds.json', read), checked('dataset.json', read), checked('embeddings.json', read), checked('text.f32', read),
    ])
    // Deserialize only after matching the exact reviewed documents, including all prompt and row data.
    const decoder = new TextDecoder()
    const master = JSON.parse(decoder.decode(birds))
    const release = JSON.parse(decoder.decode(dataset))
    const manifest = JSON.parse(decoder.decode(embeddings))
    if (manifest.model !== 'imageomics/bioclip-2' || manifest.revision !== revision ||
        manifest.datasetVersion !== release.datasetVersion || master.datasetVersion !== release.datasetVersion ||
        manifest.masterSha256 !== release.masterSha256 || manifest.sha256 !== hashes['text.f32'] ||
        manifest.count !== release.speciesCount || manifest.count !== 711 || manifest.dimensions !== dimensions ||
        binary.byteLength !== 711 * dimensions * 4 || manifest.dtype !== 'float32-le') {
      throw new Error('Incompatible catalogue and vectors')
    }
    const species = joinRows(master.species, manifest.rows)
    validateRegion(release.masterSha256, species)
    const view = new DataView(binary)
    const vectors = new Float32Array(binary.byteLength / 4)
    for (let i = 0; i < vectors.length; i++) vectors[i] = view.getFloat32(i * 4, true)
    for (let i = 0; i < vectors.length; i += dimensions) checkUnit(vectors.subarray(i, i + dimensions))
    const localized = khmerNames(master.names)
    const catalogue = species.map(bird => ({ ...bird, khmerName: localized.get(bird.id)?.primary }))
    const pins = protocol === 2 ? legacyHashes : hashes
    const official = protocol >= 2 ? officialData(
      JSON.parse(decoder.decode(await checked('official.json', read, pins))),
      await checked('official.f32', read, pins), catalogue, revision,
    ) : undefined
    return { species: catalogue, vectors, official }
  } }
}
