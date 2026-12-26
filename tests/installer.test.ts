import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { changed, Installer, initialInstall, type Installation } from '../src/infrastructure/installer'
import { hashes, key, revision, sha256, validateRelease, type Release } from '../src/infrastructure/release'
import region from '../data/occurrence/cambodia.json'

// Simulate small packages. The real catalogue join and pinned binaries run in check-offline.mjs.
const validate = vi.hoisted(() => vi.fn())
vi.mock('../src/infrastructure/assets', () => ({ repository: () => ({ load: validate }) }))

const pins = { ...hashes }
const entries = new Map<string, ArrayBuffer>()
const cache = {
  async match(path: string) {
    const bytes = entries.get(path)
    return bytes && new Response(bytes)
  },
  async put(path: string, response: Response) {
    entries.set(path, await response.arrayBuffer())
  },
  async keys() { return [...entries.keys()].map(url => new Request(url)) },
  async delete(path: Request | string) { return entries.delete(typeof path === 'string' ? path : path.url) },
}
let release: Release
const data = new Map<string, string>()
const requests: string[] = []
let state: Installation
let installer: Installer
let failure = ''

async function file(path: string, body: string) {
  data.set(path, body)
  const bytes = new TextEncoder().encode(body)
  return { path, bytes: bytes.length, sha256: await sha256(bytes.buffer) }
}

async function fetchAsset(input: string, init: RequestInit) {
  const path = new URL(input).pathname.slice(1)
  if (path === 'ai-release.json') return Response.json(release)
  requests.push(path)
  if (path === 'local-ai/text.f32') {
    if (failure === 'quota') throw new DOMException('No space', 'QuotaExceededError')
    if (failure === 'cancel') {
      installer.cancel()
      init.signal?.throwIfAborted()
    }
    if (failure === 'short') return new Response('x')
    if (failure === 'corrupt') return new Response('x'.repeat(data.get(path)!.length))
  }
  return new Response(data.get(path))
}

function restart() {
  state = initialInstall
  installer = new Installer(next => { state = next })
  return installer.inspect()
}

beforeEach(async () => {
  vi.stubGlobal('location', { origin: 'https://bird.test' })
  vi.stubGlobal('navigator', { onLine: true, storage: { estimate: async () => ({ quota: 5000, usage: 1 }) } })
  vi.stubGlobal('caches', { open: async () => cache, delete: async () => entries.clear() })
  vi.stubGlobal('fetch', fetchAsset)
  entries.clear()
  requests.length = 0
  failure = ''
  validate.mockReset().mockResolvedValue({})
  const files = await Promise.all(Object.keys(pins).map(name => file('local-ai/' + name, name)))
  hashes['encoder.onnx'] = files[0].sha256
  hashes['text.f32'] = files[1].sha256
  hashes['official.f32'] = files.find(file => file.path.endsWith('official.f32'))!.sha256
  release = { protocol: 3, model: revision, dataset: '0.2.2', master: region.masterSha256,
    embeddings: hashes['text.f32'], files }
  await restart()
})

afterEach(() => {
  Object.assign(hashes, pins)
  vi.unstubAllGlobals()
})

test('explicit approval, byte totals, concurrent install guard and removal', async () => {
  expect(requests).toEqual([])
  expect(state.total).toBe(release.files.reduce((sum, f) => sum + f.bytes, 0))
  await Promise.all([installer.install(), installer.install()])
  expect(requests).toHaveLength(release.files.length)
  expect(state.installed).toEqual(release)
  await restart()
  expect([state.error, entries.size]).toEqual([undefined, release.files.length + 1])
  expect(state.installed).toEqual(release)
  expect(state.total).toBe(0)
  await installer.remove()
  expect(entries.size).toBe(0)
  expect(state.installed).toBeUndefined()
})

test.each(['short', 'corrupt', 'cancel', 'quota'])('recovers from %s without downloading verified files again', async reason => {
  failure = reason
  await installer.install()
  expect(state.installed).toBeUndefined()
  expect(entries.has(key('active'))).toBe(false)
  expect(state.error).toBe(({ short: 'download', corrupt: 'corrupt', cancel: undefined, quota: 'quota' })[reason])
  failure = ''
  await restart()
  await installer.install()
  expect(state.installed).toEqual(release)
  expect(requests.filter(path => path.endsWith('encoder.onnx'))).toHaveLength(1)
})

test('insufficient space blocks all downloads', async () => {
  vi.stubGlobal('navigator', { storage: { estimate: async () => ({ usage: 20, quota: 21 }) } })
  await installer.install()
  expect(state.error).toBe('quota')
  expect(requests).toHaveLength(0)
})

test('evicted and corrupt entries are detected on restart and only those files are repaired', async () => {
  await installer.install()
  entries.delete(key(release.files[0].sha256))
  await cache.put(key(release.files[1].sha256), new Response('damaged'))
  requests.length = 0
  await restart()
  expect(state.installed).toBeUndefined()
  expect(state.error).toBe('corrupt')
  await installer.install()
  expect(requests).toEqual(['local-ai/encoder.onnx', 'local-ai/text.f32'])
  expect(state.installed).toEqual(release)
})

test('a failed compatible update keeps the previous package usable and retries without refetching', async () => {
  await installer.install()
  const first = structuredClone(release)
  const path = release.files[2].path
  release.files[2] = await file(path, 'updated')
  requests.length = 0
  await restart()
  expect(changed(first, first)).toBe(false)
  expect(changed(first, release)).toBe(true)
  expect(state.total).toBe(7)
  validate.mockRejectedValueOnce(new Error('Incompatible catalogue'))
  await installer.install()
  expect(state.error).toBe('corrupt')
  expect(await new Response(entries.get(key('active'))).json()).toEqual(first)
  await restart()
  expect(state.installed).toEqual(first)
  await installer.install()
  expect(requests).toEqual([path])
  expect(state.installed).toEqual(release)
  expect(entries.has(key(first.files[2].sha256))).toBe(false)
})

test('read legacy installations without accepting an incomplete new installation', () => {
  const old = { ...release, protocol: 1, files: release.files.filter(f => !f.path.includes('official.')) }
  expect(validateRelease(old, false, true)).toEqual(old)
  expect(() => validateRelease(old, false)).toThrow()
  expect(() => validateRelease({ ...release, files: old.files }, false, true)).toThrow()
})

test('rejects missing dependencies, unknown paths and incompatible pins', () => {
  expect(() => validateRelease(release, true)).toThrow()
  for (const change of [{ model: 'other' }, { dataset: 'old' }, { master: 'invalid' },
    { embeddings: 'unknown' }, { files: release.files.slice(1) },
    { files: release.files.map(f => ({ ...f, path: 'https://external.invalid' })) }]) {
    expect(() => validateRelease({ ...release, ...change })).toThrow()
  }
})
