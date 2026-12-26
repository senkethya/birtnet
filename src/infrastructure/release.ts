import region from '../../data/occurrence/cambodia.json'

export const cacheName = 'birdnet-ai-v1'
export const revision = '2957b322090f9cb17ae72c71981c7218a28d81e0'
// Pinned R15.5, BETA-03A.1 and BETA-01E release. JSON digests use JSON.stringify after parsing
// so line endings and whitespace do not affect the browser's integrity check.
export const hashes = {
  'encoder.onnx': 'e2543092c45aa4f9428dfb19d34dca790d189ca1d4d34cb98396cd37a0ffb37b',
  'text.f32': '31ed97f9a5f504cb74144a81b1e160e090ea5d8dfe7978c1a69be12442ff94a1',
  'birds.json': 'b4bfc885c8fd5acac1c49f46ea05750b6183dbb446340f3010b47a8429690604',
  'dataset.json': 'e1861f1451288e27ca5fccc625e8a8a89e19d3fe6c69454e742df4ffeff4bfbe',
  'official.f32': 'df4e169ce6b2a8cd5dbda7768e53ea7a3014a3b64baa91c5cdd6120412443d89',
  'official.json': '35c8fba205f801b863a91cccdec20c834b7bfb295fa16e1cefd8ef7dbf1168f2',
  'embeddings.json': '2034a721edeaa7867e45a37fa6b042be2737769f04a2dfdc84317012e2d647c8',
}

export const legacyHashes = { ...hashes,
  'official.f32': 'e13c3e2cc55a0a2624d0293c05083c104a5a64e94c24959558da8d719e406ca7',
  'official.json': 'e152fa32768a1128f41120b6358215667b9b97c8c4aad08814dfd92b8c9d39b1',
}

export type Name = keyof typeof hashes
export interface Asset { path: string, bytes: number, sha256: string }
export interface Release {
  protocol: number
  model: string
  embeddings: string
  dataset: string
  master: string
  files: Asset[]
}

export function url(path: string) {
  return new URL(import.meta.env.BASE_URL + path, location.origin).href
}

export async function sha256(data: ArrayBuffer) {
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}

export function validateRelease(value: Release, production = import.meta.env.PROD, installed = false): Release {
  // Existing protocol 1 installations can still use the original classifier offline.
  const legacy = installed && value.protocol === 1
  const previous = installed && value.protocol === 2
  const required = Object.keys(hashes).filter(name => !legacy || !name.startsWith('official.')).map(name => 'local-ai/' + name)
  if ((!legacy && !previous && value.protocol !== 3) || value.master !== region.masterSha256 || value.dataset !== '0.2.2' ||
      value.model !== revision || value.embeddings !== hashes['text.f32'] || !Array.isArray(value.files)) {
    throw new Error('Incompatible release')
  }
  const paths = new Set<string>()
  for (const file of value.files) {
    if (!Number.isSafeInteger(file.bytes) || file.bytes < 1 || file.bytes > 512 * 1024 * 1024 ||
        !/^[a-f0-9]{64}$/.test(file.sha256) || typeof file.path !== 'string' || paths.has(file.path)) {
      throw new Error('Invalid asset')
    }
    paths.add(file.path)
    if ((file.path === 'local-ai/encoder.onnx' && file.sha256 !== hashes['encoder.onnx']) ||
        (file.path === 'local-ai/official.f32' && file.sha256 !== (previous ? legacyHashes : hashes)['official.f32']) ||
        (file.path === 'local-ai/text.f32' && file.sha256 !== value.embeddings)) throw new Error('Invalid binary')
  }
  const runtime = [/^assets\/identify\.worker-[\w-]+\.js$/, /^assets\/ort-wasm-[\w.-]+\.wasm$/, /^assets\/ort-wasm-[\w.-]+\.mjs$/]
  if (paths.size !== required.length + (production ? runtime.length : 0) ||
      required.some(path => !paths.has(path)) ||
      (production && !runtime.every(pattern => value.files.some(file => pattern.test(file.path))))) {
    throw new Error('Incomplete release')
  }
  return value
}

export function key(hash: string) {
  return url('_ai/' + hash)
}

export async function active(cache: Cache) {
  const entry = await cache.match(key('active'))
  return entry && validateRelease(await entry.json(), import.meta.env.PROD, true)
}

export function source(cache: Cache, release: Release) {
  return async function read(name: Name) {
    const file = release.files.find(item => item.path === 'local-ai/' + name)
    const response = file && await cache.match(key(file.sha256))
    if (!response) throw new Error('Missing installed ' + name)
    return response
  }
}
