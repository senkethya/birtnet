import { validateRegion } from '../modules/identification/eligibility'
import { checkUnit, dimensions, type Species, type SpeciesRepository } from '../modules/identification/service'

// Pinned BETA-01C.1 and BETA-01E release. JSON digests use JSON.stringify after parsing
// so line endings and whitespace do not affect the browser's integrity check.
const hashes = {
  'encoder.onnx': 'e2543092c45aa4f9428dfb19d34dca790d189ca1d4d34cb98396cd37a0ffb37b',
  'text.f32': '31ed97f9a5f504cb74144a81b1e160e090ea5d8dfe7978c1a69be12442ff94a1',
  'birds.json': 'a35f8c27adf5829518a015384952eeffbd9aef94953641166104709ff7e3b704',
  'dataset.json': '207cc6d6b06b148f061c192bcf00ad9525fa184371af79f956f83929746f92c5',
  'embeddings.json': '7fb585472cc94378654210249d9ea64b784ee0540a553c9d297567223e1e6efb',
}

async function checked(name: keyof typeof hashes): Promise<ArrayBuffer> {
  const url = new URL(import.meta.env.BASE_URL + 'local-ai/' + name, location.origin)
  const response = await fetch(url, { mode: 'same-origin', redirect: 'error' })
  if (!response.ok) throw new Error('Missing ' + name)
  const data = name.endsWith('.json')
    ? new TextEncoder().encode(JSON.stringify(await response.json())).buffer
    : await response.arrayBuffer()
  const digest = await crypto.subtle.digest('SHA-256', data)
  const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
  if (hash !== hashes[name]) throw new Error('Checksum mismatch for ' + name)
  return data
}

export async function modelBytes() {
  return new Uint8Array(await checked('encoder.onnx'))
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

export const repository: SpeciesRepository = {
  async load() {
    const [birds, dataset, embeddings, binary] = await Promise.all([
      checked('birds.json'), checked('dataset.json'), checked('embeddings.json'), checked('text.f32'),
    ])
    // Deserialize only after matching the exact reviewed documents, including all prompt and row data.
    const decoder = new TextDecoder()
    const master = JSON.parse(decoder.decode(birds))
    const release = JSON.parse(decoder.decode(dataset))
    const manifest = JSON.parse(decoder.decode(embeddings))
    if (manifest.datasetVersion !== release.datasetVersion || master.datasetVersion !== release.datasetVersion ||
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
    return { species, vectors }
  },
}
