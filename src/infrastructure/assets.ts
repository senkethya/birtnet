import { checkUnit, dimensions, type Species, type SpeciesRepository } from '../modules/identification/service'

// Pinned BETA-01C and BETA-01E release. JSON digests use JSON.stringify after parsing
// so line endings and whitespace do not affect the browser's integrity check.
const hashes = {
  'encoder.onnx': 'e2543092c45aa4f9428dfb19d34dca790d189ca1d4d34cb98396cd37a0ffb37b',
  'text.f32': '3da23b73269d0e5ab2b408246acb2746a3c76c4b3baed974e92d2ee088474a66',
  'birds.json': '939484d7cba34b647620e32db0c9254f04c08ea17781c22af8a0f8fbeec66434',
  'dataset.json': '4794b4861a45f30a96a532809b86dc0213fc6cf66f501a9d3ae9e1062f8f2a61',
  'embeddings.json': '7c81eec228961e378a286729afd2e2c42ba47a70b56b671ee8821c4db0708844',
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
    const { id, englishName, scientificName, occurrenceStatus } = bird
    return { id, englishName, scientificName, occurrenceStatus }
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
        manifest.count !== release.speciesCount || manifest.count !== 707 || manifest.dimensions !== dimensions ||
        binary.byteLength !== 707 * dimensions * 4 || manifest.dtype !== 'float32-le') {
      throw new Error('Incompatible catalogue and vectors')
    }
    const species = joinRows(master.species, manifest.rows)
    const view = new DataView(binary)
    const vectors = new Float32Array(binary.byteLength / 4)
    for (let i = 0; i < vectors.length; i++) vectors[i] = view.getFloat32(i * 4, true)
    for (let i = 0; i < vectors.length; i += dimensions) checkUnit(vectors.subarray(i, i + dimensions))
    return { species, vectors }
  },
}
