import region from '../../data/occurrence/cambodia.json'
import type { Bird } from '../modules/bird/catalogue'
import type { Profile, Reference } from '../modules/identification/research'
import { checkUnit, dimensions } from '../modules/identification/service'
import { hashes, revision, sha256 } from './release'
import { catalogue } from './catalogue'

const checksum = '3ece972a7f5a07767c70b70c95afc4d27fafcf0cf807245d754b47b318059fdf'

function vector(encoded: string) {
  const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0))
  if (bytes.length !== dimensions * 4) throw Error('Invalid vector size')
  const view = new DataView(bytes.buffer)
  const values = Float32Array.from({ length: dimensions }, (_, i) => view.getFloat32(i * 4, true))
  checkUnit(values)
  return values
}

interface Bundle {
  meta: Record<'version' | 'selection' | 'model' | 'revision' | 'encoder' | 'embeddings' | 'master' | 'dataset' | 'split', string>
  rows: (Omit<Profile, 'characteristic' | 'references'> & { characteristic: string, references: Reference<string>[] })[]
}

export async function validateResearch(bytes: ArrayBuffer, birds: Bird[]) {
  if (await sha256(bytes) !== checksum) throw Error('Unexpected research package')
  const { meta, rows }: Bundle = JSON.parse(new TextDecoder().decode(bytes))
  const byId = new Map(birds.map(b => [b.id, b]))
  if (meta.version !== 'AI-A03.2' || meta.model !== 'imageomics/bioclip-2' ||
      meta.revision !== revision || meta.encoder !== hashes['encoder.onnx'] ||
      meta.embeddings !== hashes['text.f32'] || meta.master !== region.masterSha256 ||
      meta.dataset !== '0.2.2' || byId.size !== 711 || rows.length !== 6 ||
      region.verifiedRecorded.length !== 623 || region.verifiedRecorded.some(id => !byId.has(id))) {
    throw Error('Incompatible research package')
  }
  const profiles = new Map<string, Profile>()
  for (const row of rows) {
    if (profiles.has(row.id) || !region.verifiedRecorded.includes(row.id) ||
        byId.get(row.id)?.scientificName !== row.scientificName || row.references.length !== 3 ||
        new Set(row.references.map(r => r.referenceId)).size !== 3 ||
        row.references.some(r => !/^[a-f0-9]{64}$/.test(r.referenceId))) {
      throw Error('Invalid research identity')
    }
    const references = row.references.map(r => ({ ...r, vector: vector(r.vector) }))
    profiles.set(row.id, { ...row, characteristic: vector(row.characteristic), references })
  }
  return { meta: { ...meta, checksum }, profiles, birds, byId }
}

export async function loadResearch() {
  const response = await fetch('/_research/vectors.json', { mode: 'same-origin', redirect: 'error', cache: 'no-store' })
  if (!response.ok) throw Error('Missing research package')
  return validateResearch(await response.arrayBuffer(), await catalogue.load())
}

export type ResearchData = Awaited<ReturnType<typeof loadResearch>>

export async function downloadCase(file: File, record: object) {
  const photoSha256 = await sha256(await file.arrayBuffer())
  const json = JSON.stringify({ schemaVersion: 2, timestamp: new Date().toISOString(), photoSha256, ...record }, null, 2)
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  link.download = 'birdnet-case-' + photoSha256.slice(0, 12) + '.json'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
const weightKey = 'birdnet.research.weights'

export function readWeights() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(weightKey) ?? '{}')
    const { characteristic, reference, three = 75 } = saved
    if ([characteristic, reference, three].every(n => Number.isInteger(n) && n >= 0 && n <= 100)) {
      return { characteristic: Number(characteristic), reference: Number(reference), three: Number(three) }
    }
  } catch { /* Storage may be disabled. Keep the page defaults. */ }
  return { characteristic: 50, reference: 75, three: 75 }
}

export function rememberWeights(weights: ReturnType<typeof readWeights>) {
  try { sessionStorage.setItem(weightKey, JSON.stringify(weights)) }
  catch { /* React still retains both settings for this page. */ }
}
